import { defineConfig } from 'vitest/config';

// The OVH suite uses Node's test runner against generated Worker output.
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] } });
