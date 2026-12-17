const {test}=require("node:test");
const assert=require("node:assert/strict");
const {DatabaseSync}=require("node:sqlite");
const {stripTypeScriptTypes}=require("node:module");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const src=n=>readFileSync(path.resolve(__dirname,"../src",n+".ts"),"utf8");
const uri=s=>"data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(s)).toString("base64");
const app=()=>import(uri(src("games").replace(/"\.\/(gamesTriviaBank|gamesExtraBank)"/g,(_,module)=>JSON.stringify(uri(src(module))))));

test("Five game types complete through the normal room API", async () => {
 const {handleGames}=await app();
 const db=new DatabaseSync(":memory:");
 for (const name of ["0007_multiplayer_games.sql", "0016_games_v2.sql"])
   db.exec(readFileSync(path.resolve(__dirname,"../migrations",name),"utf8"));
 const bind=(sql,args=[])=>({bind:(...a)=>bind(sql,a),first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>db.prepare(sql).run(...args)});
 const env={DB:{prepare:bind,batch:async entries=>{for(const e of entries)await e.run()}}};
 async function api(path,body,status=200){
   const url=new URL("https://games.example.invalid/games/rooms"+path);
   const res=await handleGames(new Request(url,body===undefined?{}:{method:"POST",body:JSON.stringify(body)}),env,url);
   const json=await res.json(); assert.equal(res.status,status,JSON.stringify(json)); return json.room;
 }
 const a="playerAAA",b="playerBBB",c="playerCCC";
 let code;
 const act=(type,playerId=a,fields={},status=200)=>api("/"+code+"/action",{type,playerId,...fields},status);
 const get=(id=a)=>api("/"+code+"?playerId="+id);
 async function create(gameType,difficulty,supportsWordRaceReview){
   const room=await api("",{gameType,category:"sports",difficulty,supportsWordRaceReview,playerId:a,playerName:"Host"});
   code=room.code;
   await api("/join",{code,playerId:b,playerName:"Guest"});
   return room;
 }
 let room=await create("trivia","hard");
 assert.equal(room.difficulty,"hard");
 room=await act("start");
 const question=room.state.question;
 await Promise.all([act("answer",a,{answer:0}), act("answer",b,{answer:1})]);
 room=await get(); assert.equal(room.state.phase,"results"); assert.equal(room.state.answeredPlayerIds.length,2);
 room=await act("next"); assert.notDeepEqual(room.state.question,question);
 assert.equal((await create("trivia")).difficulty,"easy");
 await create("imposter");
 await act("start",a,{},409);
 await api("/join",{code,playerId:c,playerName:"Third"});
 room=await act("start");
 assert.equal(room.state.phase,"discussion");
 await act("vote",a,{targetPlayerId:b});await act("vote",b,{targetPlayerId:c});
 assert.equal((await act("vote",c,{targetPlayerId:b})).state.phase,"results");
 await create("clue");
 room=await act("start");
 assert.ok(room.private.word);
 assert.equal((await act("clue_correct",a,{guessedBy:b})).state.phase,"results");
 await create("wordrace",undefined,true);
 room=await act("start");
 const answer=room.state.letter.en+"ample";
 await act("wordrace_submit",a,{answers:{insan:answer,jamad:answer}});
 room=await act("wordrace_submit",b,{answers:{insan:answer}});
 assert.equal(room.state.phase,"review");
 assert.equal(room.state.wordRaceReview,undefined);
 assert.equal((await get()).state.wordRaceReview[a].insan,answer);
 await act("wordrace_review",b,{},403);
 room=await act("wordrace_review",a,{rejected:{[a]:["jamad"]}});
 assert.equal(room.state.phase,"results");
 assert.equal(room.state.wordRaceScores[a].insan,5);
 assert.equal(room.state.wordRaceScores[a].jamad,0);
 await act("wordrace_review",a,{},409);
 assert.equal((await get()).players.find(p=>p.id===a).score,5);
 await create("wordrace");
 room=await act("start");
 await act("wordrace_submit",a,{answers:{}});
 assert.equal((await act("wordrace_submit",b,{answers:{}})).state.phase,"results");
 await create("wordpuzzle");
 room=await act("start"); const puzzle=room.state.puzzle;
 assert.deepEqual((await get(b)).state.puzzle,puzzle);
 await act("puzzle_answer",a,{answer:"guess"});
 assert.equal((await act("puzzle_answer",b,{answer:"guess"})).state.phase,"results");
 assert.notDeepEqual((await act("next")).state.puzzle.clue,puzzle.clue);
 // Complete five real rounds per game using the expanded banks.
 for (const type of ["trivia","imposter","clue","wordrace","wordpuzzle"]) {
   await create(type, "hard", true);
   if (type === "imposter") await api("/join",{code,playerId:c,playerName:"Third"});
   let round=await act("start");
   const prompts=new Set();
   for (let n=1;n<=5;n++) {
     assert.equal(round.state.round,n);
     if (type==="trivia") {
       prompts.add(round.state.question.prompt.en);
       await Promise.all([act("answer",a,{answer:0}),act("answer",b,{answer:1})]);
     } else if (type==="imposter") {
       const views=await Promise.all([get(a),get(b),get(c)]);
       prompts.add(views.find(view=>view.private.word).private.word.en);
       await Promise.all([act("vote",a,{targetPlayerId:b}),act("vote",b,{targetPlayerId:c}),act("vote",c,{targetPlayerId:b})]);
     } else if (type==="clue") {
       const active=round.state.activePlayerId;
       prompts.add((await get(active)).private.word.en);
       await act("clue_skip",active);
     } else if (type==="wordrace") {
       prompts.add(round.state.letter.en);
       await Promise.all([act("wordrace_submit",a,{answers:{}}),act("wordrace_submit",b,{answers:{}})]);
       if(n===1){
         assert.equal((await get()).state.phase,"review");
         const now=Date.now;
         try { Date.now=()=>now()+46_000; assert.equal((await get()).state.phase,"results"); }
         finally { Date.now=now; }
       } else await act("wordrace_review",a,{rejected:{}});
     } else {
       prompts.add(round.state.puzzle.clue.en);
       assert.deepEqual(round.state.puzzle,(await get(b)).state.puzzle);
       await Promise.all([act("puzzle_answer",a,{answer:"one"}),act("puzzle_answer",b,{answer:"two"})]);
     }
     assert.equal((await get()).state.phase,"results");
     if(n<5) round=await act("next");
   }
   assert.equal(prompts.size,5,type+" repeated a prompt within a match");
   assert.equal((await get()).status,"finished");
   assert.equal(db.prepare("SELECT rounds_played FROM game_results WHERE room_code=?").get(code).rounds_played,5);
 }
 db.close();
});
