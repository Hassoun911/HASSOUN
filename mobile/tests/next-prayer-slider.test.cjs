const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {test}=require("node:test");
const {transformSync}=require("@babel/core");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const {code}=transformSync(read("src/NextPrayerSlider.tsx"),{
  filename:"NextPrayerSlider.tsx",configFile:false,babelrc:false,
  plugins:[["@babel/plugin-transform-typescript",{allExtensions:true,isTSX:true}],
    ["@babel/plugin-transform-react-jsx",{runtime:"automatic"}],"@babel/plugin-transform-modules-commonjs"]
});
function find(value,id){
  if(Array.isArray(value)) return value.map(x=>find(x,id)).find(Boolean);
  return value?.props?.testID===id ? value : findChildren(value,id);
}
function findChildren(value,id){return value?.props ? find(value.props.children,id) : undefined;}
function strings(value){
  if(Array.isArray(value)) return value.flatMap(strings);
  if(typeof value==="string") return [value];
  return value?.props ? strings(value.props.children) : [];
}
function harness(w,fontScale=1) {
  let cursor=0, ref=0;
  const states=[],refs=[],swipes=[];
  const exports={};
  vm.runInNewContext(code,{
    exports,
    setInterval(){throw new Error("Unexpected autoplay");},
    setTimeout(){throw new Error("Unexpected autoplay");},
    require(name){
      if(name==="react")return {
        useLayoutEffect(){},
        useRef(value){const i=ref++;return refs[i]??=( {current:value??{scrollTo:v=>swipes.push(v)}} );},
        useState(value){const i=cursor++;if(!(i in states))states[i]=value;return [states[i],v=>states[i]=v];}
      };
      if(name==="react/jsx-runtime")return {jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
      if(name==="react-native")return {useWindowDimensions:()=>({fontScale}),Animated:{View:"AnimatedView"},
        Pressable:"Pressable",ScrollView:"ScrollView",Text:"Text",View:"View",StyleSheet:{create:x=>x}};
      throw new Error(name);
    }
  });
  const draw=(locale="en")=>{
    cursor=0;ref=0;return exports.NextPrayerSlider({
      locale,arabicName:"الظهر",englishName:"Dhuhr",prayerTime:"12:28 p.m.",dayLabel:"Tomorrow",secondsRemaining:14701
    });
  };
  const before=draw();
  before.props.children[0].props.onLayout({nativeEvent:{layout:{width:w}}});
  return {draw,swipes};
}
test("Home prayer hero defaults to split and stays there until a swipe or dot tap",()=>{
  const {draw,swipes}=harness(393);
  let tree=draw();
  assert.equal(find(tree,"home-next-prayer-dot-1").props.accessibilityState.selected,true);
  const pager=find(tree,"home-next-prayer-slider");
  assert.ok(pager.props.horizontal && pager.props.pagingEnabled);
  assert.equal(swipes.length,0);
  pager.props.onScroll({nativeEvent:{contentOffset:{x:393}}});
  assert.equal(find(draw(),"home-next-prayer-dot-2").props.accessibilityState.selected,true);
  find(draw(),"home-next-prayer-dot-3").props.onPress();
  assert.equal(swipes[0].x,786);
  assert.equal(find(draw(),"home-next-prayer-dot-3").props.accessibilityState.selected,true);
});
test("Three layouts have equal height and share prayer data across narrow, normal and tablet widths",()=>{
  for(const [width,scale,locale] of [[294,1.25,"en"],[393,1,"ar"],[768,1,"en"]]){
    const {draw}=harness(width,scale);
    const tree=draw(locale);
    const pages=[1,2,3].map(n=>find(tree,"home-next-prayer-layout-"+n));
    const heights=pages.map(p=>p.props.style.find(x=>x?.height)?.height);
    assert.ok(heights[0]&&heights.every(h=>h===heights[0]));
    for(const p of pages)for(const live of ["Dhuhr","12:28 p.m.","Tomorrow","04","05","01"])assert.ok(strings(p).includes(live),live);
    for(const p of pages){
      const visible=strings(p);
      for(const unit of ["HRS","MIN","SEC","س","د","ث"])assert.ok(!visible.includes(unit),unit);
      assert.ok(visible.includes(locale==="ar"?"الوقت المتبقي":"TIME LEFT"));
    }
  }
});
