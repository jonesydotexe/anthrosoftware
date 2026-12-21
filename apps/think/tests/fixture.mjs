export function fixture(n){
 if(!Number.isInteger(n)||n<5||n>10000)throw Error('Expected 5 to 10000 nodes');
 const columns=Math.ceil(Math.sqrt(n));
 return {
  nodes:Array.from({length:n},(_,i)=>({id:'n'+i,type:'text',text:'Test note '+i,x:(i%columns)*260-520,y:Math.floor(i/columns)*140-280,width:220,height:105})),
  edges:Array.from({length:n*4},(_,i)=>({id:'e'+i,fromNode:'n'+(i%n),toNode:'n'+((i%n+1+Math.floor(i/n))%n),label:'link'}))
 };
}
