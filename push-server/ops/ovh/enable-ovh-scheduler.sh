#!/usr/bin/env bash
# Requires canonical reads over the writable Cloudflare gateway, original cron verified disabled,
# and watchdog safely completed. Does not send an artificial test reminder.
set -Eeuo pipefail
umask 077
[[ "$#" -eq 2 && "$1" =~ ^[a-f0-9]{64}$ && "$2" =~ ^[a-f0-9]{32}$ ]]
base="$(realpath "$(dirname "$0")/..")"
state="$base/final/verified-restore/$1"
test "$(cat "$state/production-writes.enabled")" = "$2"
test "$(cat "$state/old-cron-off-confirmed")" = "$2"
test "$(cat "$state/watchdog-disarmed")" = "$2"
test ! -e "$state/scheduler.enabled"
test "$(sudo -n docker inspect -f '{{range .Mounts}}{{if eq .Destination "/state"}}{{.Source}}{{end}}{{end}}' hassoun-final-writable)" = "$state"
test "$(sudo -n docker inspect -f '{{.State.Running}}' hassoun-final-writable)" = true
test "$(curl -fsS -D - -o /dev/null https://wopt-prayer-push.wopt-windsor.workers.dev/health | grep -ci '^X-Hassoun-OVH-Mode: writable')" = 1
sudo -n test ! -e /etc/systemd/system/hassoun-reminders.service
sudo -n test ! -e /etc/systemd/system/hassoun-reminders.timer
sudo -n docker exec hassoun-final-writable sh -c 'command -v flock >/dev/null'
work="$(mktemp -d)"
trap 'rm -f -- "$work/hassoun-reminders.service" "$work/hassoun-reminders.timer"; rmdir "$work"' EXIT
cat >"$work/hassoun-reminders.service" <<UNIT
[Unit]
Description=Hassoun private reminder scheduler
After=docker.service network-online.target
Requires=docker.service
ConditionPathExists=$state/scheduler.enabled

[Service]
Type=oneshot
TimeoutStartSec=infinity
ExecStart=/usr/bin/docker exec hassoun-final-writable /usr/bin/flock --nonblock --conflict-exit-code 0 /state/scheduler.lock /usr/local/bin/node /app/server.mjs tick /state /config.json
UNIT
cat >"$work/hassoun-reminders.timer" <<'UNIT'
[Unit]
Description=Run one Hassoun reminder scheduler each minute

[Timer]
OnCalendar=*-*-* *:*:00
AccuracySec=2s
Persistent=false
Unit=hassoun-reminders.service

[Install]
WantedBy=timers.target
UNIT
sudo -n systemd-analyze verify "$work/hassoun-reminders.service" "$work/hassoun-reminders.timer"
sudo -n install -m 644 -- "$work/hassoun-reminders.service" /etc/systemd/system/hassoun-reminders.service
sudo -n install -m 644 -- "$work/hassoun-reminders.timer" /etc/systemd/system/hassoun-reminders.timer
sudo -n systemctl daemon-reload
(set -o noclobber; printf '%s\n' "$2" > "$state/scheduler.enabled")
if ! sudo -n systemctl enable --now hassoun-reminders.timer; then
  rm -f -- "$state/scheduler.enabled"
  exit 2
fi
sudo -n systemctl is-active hassoun-reminders.timer
printf '%s\n' 'PASS single OVH timer active; verify the first natural tick in logs'
