'use strict';
// Opening route, secondary route, closing route, lead-fire doctrine,
// surface escort response, tempo. These are arcade choreography choices.
window.IronGame.Formations=(function({Data:D,Tactics:T}) {
  const plans={
    KOR:'arrow hook splice relay twin 1.10',
    JPN:'petal braid pierce cross volley 1.05',
    CHN:'pincer grid wheel wall chase 1.07',
    RUS:'wall break hook spear burst .92',
    EUR:'wheel splice arrow cross burst 1.06',
    ISR:'pierce hook grid seek twin 1.12',
    IND:'braid pincer petal mine chase .98',
    GBR:'arrow splice bank escort volley 1.02',
    TUR:'splice break wheel seek stagger 1.11',
    AUS:'hook pincer bank cross twin 1.02',
    SWE:'grid arrow braid relay stagger 1.08',
    BRA:'bank petal break ripple chase .97',
    FRA:'petal pierce wall escort burst 1.04',
    DEU:'wall grid hook wall twin .99',
    ITA:'wheel petal pincer ripple stagger 1.01',
    ESP:'pincer braid bank seek volley .98',
    NLD:'bank hook splice spear twin .99',
    NOR:'hook pierce braid mine volley 1.09',
    FIN:'grid break arrow cross chase 1.05',
    POL:'pierce arrow wall ripple burst 1.03',
    UKR:'splice bank hook mine stagger 1.05',
    CZE:'break splice pierce spear chase .94',
    SRB:'wall bank arrow relay stagger .95',
    CHE:'braid grid pincer escort twin 1.03',
    AUT:'break wheel bank cross volley .96',
    ROU:'bank wall pincer ripple twin 1',
    SVK:'grid splice hook spear burst .96',
    BEL:'arrow wall grid mine twin .97',
    DNK:'hook braid petal seek burst 1.03',
    GRC:'petal hook arrow spear chase .99',
    PAK:'pincer pierce break relay burst 1.11',
    TWN:'break pincer grid wall volley 1.08',
    IRN:'wheel wall petal mine stagger .93',
    SGP:'pierce bank arrow seek chase 1.14',
    IDN:'braid wheel wall ripple burst .96',
    ARE:'splice arrow break escort twin 1.07',
    PRK:'wall pierce splice mine chase .96',
    ZAF:'arrow break wheel ripple volley 1.08',
    EGY:'wheel arrow braid wall burst 1.02',
    CAN:'hook grid pincer escort stagger 1.04',
    ARG:'petal bank wall relay volley .98',
    CHL:'bank splice pierce cross chase 1.06'
  };
  const profiles=Object.fromEntries(Object.entries(plans).map(([code,str])=>{
    const [a,b,c,shot,ground,rate]=str.split(' ');
    return [code,{routes:[a,b,c],shot,ground,rate:Number(rate)}];
  }));
  // Each trajectory is sampled as a displacement, not an absolute position.
  // Hits, Red's knockback and Blue's pull persist on the very next tick.
  const {sin,cos,PI}=Math;
  const smooth=t=>{t=T.clamp(t,0,1);return t*t*(3-2*t);};
  function lane(route,t,n) {
    const k=n-2,side=n%2?-1:1;
    switch(route) {
      case 'arrow': return .113*k+.16*sin(t*1.8);
      case 'hook': return -.348+.695*smooth(t/1.98)-.52*smooth((t-1.96)/1.22)+k*.032;
      case 'splice': return .162*k*cos(t*2.4)-.085*sin(t*2.78);
      case 'petal': return .156*k*(.22+.88*sin(t*1.88))+.073*cos(3*t);
      case 'pincer': return (k===0?0:Math.sign(k))*(.37-.66*smooth((t-.41)/1.76))+.044*k+.06*sin(t*2.8);
      case 'wheel': return .297*cos(t*1.84+n*2*PI/5)+.052*sin(t*2.44);
      case 'grid': return .151*k+(k===0?0:side*.107)*Math.tanh(sin(3.1*t)*3.4);
      case 'braid': return .266*sin(t*1.91+n*1.28)+k*.042;
      case 'wall': return .173*k+.077*Math.tanh(sin(t*2.64)*1.83);
      case 'break': return .053*k+.256*side*smooth((t-.66)/.52)+.111*cos(t*2);
      case 'pierce': return .063*k-.28+.57*smooth(t/2.46)+.067*sin(t*2.5);
      case 'bank': return -.28+.14*(k+1)+.246*sin(t*1.85+n*.18);
    }
  }
  function create({spawn,aim,fire,fan}) {
    function deploy(s,fighters,side) {
      const group=s.groups++, profile=profiles[s.map.code];
      const routes=profile.routes;
      const k=group%3;
      if(!k || !s.routeOrder) {
        s.routeOrder=routes.slice();
        // Carry the nation's signature into each sortie. Shuffle only the
        // follow-up passes, preserving all three in a cycle.
        if (!s.review && Math.random()<.5) s.routeOrder=[routes[0],routes[2],routes[1]];
      }
      const route=s.routeOrder[(k+s.encounter)%3];
      const tempo=profile.rate*(s.review?1:.94+Math.random()*.12);
      const formation={route,shot:profile.shot,count:5,kills:0,prize:group%2?'SP':'P'};
      const lead=(s.review?0:Math.random()-.5)*.26+1.09;
      const W=D.WIDTH,span=Math.min(710,W-22),step=s.threat;
      const gunner=s.review?1+group%2:Math.random()<.5?1:2;
      for(let n=0;n<5;n++){
        const offset=n-2;
        const gap=route==='wall'?0:route==='wheel'?46+sin(n*2*PI/5)*41:
          route==='pierce'||route==='hook'?n*37:route==='grid'?n%2*56:Math.abs(offset)*34;
        const x=W*.5+side*span*lane(route,0,n);
        const fireAt=lead+gap/175+(profile.shot==='relay'?.135*n:0);
        const fast=route==='pierce'?232:route==='wheel'?139:route==='wall'?154:179;
        spawn(s,'fighter',T.clamp(x,19,W-19),-31-gap,{
          hull:fighters[(group+n)%fighters.length],formation,side,offset,tempo,gunner,
          fire:fireAt,delay:gap/186,span,speed:fast*(.93+.027*step)*tempo
        });
      }
    }
    function move(e,dt) {
      const t=Math.max(0,e.age-e.delay)*e.tempo,route=e.formation.route,n=e.offset+2;
      const prev=Math.max(0,t-dt*e.tempo);
      const dx=e.side*e.span*(lane(route,t,n)-lane(route,prev,n));
      const rotor=route==='wheel', hold=route==='grid' || route==='petal';
      const dy=rotor?cos(t*1.84+n*2*PI/5)*78:hold?-126*sin(T.clamp(t-.72,0,1)*PI):0;
      e.x=T.clamp(e.x+dx,16,D.WIDTH-16);
      e.y+=dt*(e.speed+dy);
      e.bank+=(T.clamp(-dx/(dt*617),-.57,.57)-e.bank)*Math.min(1,dt*10);
    }
    function attack(s,e) {
      const t=s.threat,v=231+15*t, a=aim(s,e),n=e.offset;
      const main=n===0;
      if(!main && (t<2 || Math.abs(n)!==e.gunner))return;
      const profile=e.formation.shot;
      if(!main){
        const target=profile==='cross'?D.WIDTH-e.x:profile==='wall'?e.x:s.player.x;
        fire(s,e,Math.atan2(Math.max(70,s.player.y-e.y),target-e.x),v*.95,profile==='relay'?'rocket':'cross');
        return;
      }
      switch(profile) {
        case 'relay': for(let j=0;j<2;j++) fire(s,e,a,v*(.76+.34*j));break;
        case 'spear': fire(s,e,a,v*1.2,'rocket');break;
        case 'cross': fan(s,e,2,v,.37,a,'cross');break;
        case 'wall': fan(s,e,t>=3?3:2,v*.82,.29,PI/2);break;
        case 'seek': fire(s,e,a+e.side*.21,v*.75,'rocket').steer=.56;break;
        case 'mine': Object.assign(fire(s,e,a,121,'mine'),{count:t>=3?7:5,fuse:.86});break;
        case 'escort': fan(s,e,3,v*.78,.27,a);break;
        case 'ripple': fire(s,e,a+.14,v*.92);fire(s,e,a-.14,v*.75,'cross');break;
      }
    }
    function support(s,e) {
      const p=profiles[s.map.code], a=aim(s,e), v=246+s.threat*14;
      const wide=e.kind==='heavy', sector=e.serial%2?-1:1;
      const pass=e.pass=(e.pass||0)+1;
      if (p.ground==='stagger') {
        fire(s,e,a+sector*(pass%2?.11:-.11),v);
        e.fire=pass%2?.27:2.32;
        return;
      }
      if (p.ground==='twin') fan(s,e,wide?3:2,v,.21,a);
      if (p.ground==='volley') fan(s,e,wide?5:3,v*.8,.26,a);
      if (p.ground==='chase') fire(s,e,a+sector*.31,v*.79,'rocket').steer=.69;
      if (p.ground==='burst') {
        fire(s,e,a,v*1.04);fire(s,e,a,v*.73);
        if(wide)fire(s,e,a,v*.55,'rocket');
      }
      e.fire=(wide?1.88:2.18)/p.rate;
    }
    return {deploy,move,attack,support};
  }
  return {create,profiles};
})(window.IronGame);
