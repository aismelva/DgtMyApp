const DgtVisual = (() => {
const $=id=>document.getElementById(id);const scenes=[['Adelantamiento en curva',false,'¿Es correcta la maniobra del coche azul en esta curva sin visibilidad?','No. Invade el sentido contrario sin visibilidad suficiente. Debe esperar.'],['Adelantamiento en carriles del mismo sentido',true,'Si ambos carriles son para el mismo sentido y están libres, ¿puede adelantar así?','Sí, cuando la maniobra esté permitida, señalice y mantenga separación suficiente.'],['Distancia de seguridad',false,'¿Es correcto acercarse tanto al vehículo precedente?','No. Debe conservar una separación que permita detenerse sin colisionar.'],['STOP ante tráfico transversal',true,'¿Es correcto que el coche azul se detenga antes del cruce?','Sí. Debe detenerse y ceder el paso antes de continuar.'],['Ceda el paso con tráfico transversal',true,'¿Es correcto esperar a que pase el otro vehículo?','Sí. Debe ceder el paso al tráfico prioritario.'],['Mantener separación',true,'¿Es correcto mantener una separación constante si es suficiente para detenerse con seguridad?','Sí. La separación debe adaptarse a la velocidad y a las condiciones de la vía.'],['Circulación en glorieta',true,'¿Es correcto circular en el sentido indicado manteniendo la separación?','Sí. Respeta el sentido de circulación y conserva una separación segura.'],['Paso de peatones',true,'¿Es correcto detenerse antes del paso mientras cruza el peatón?','Sí. Debes ceder el paso al peatón que cruza por el paso señalizado.'],['Separación constante',true,'¿Es seguro mantener una separación suficiente con el vehículo precedente?','Sí, siempre que permita detenerse según las condiciones.'],['Aproximación al precedente',false,'¿Debe el coche azul seguir acercándose al vehículo precedente?','No. Debe ajustar la velocidad y mantener una distancia suficiente.'],['Adelantamiento en calzada de dos carriles para el mismo sentido',true,'¿Puede plantearse el adelantamiento si hay visibilidad y espacio suficientes?','Sí, si está permitido y la maniobra completa puede realizarse sin peligro.'],['Cambio al carril izquierdo del mismo sentido',true,'¿Debe comprobar el carril antes de desplazarse a la izquierda?','Sí. Debe observar, señalizar y asegurarse de que puede hacerlo sin peligro.'],['Cambio al carril derecho del mismo sentido',true,'¿Debe comprobar la separación antes de volver al carril derecho?','Sí. Debe regresar sin obligar a otros usuarios a frenar o desviarse.'],['Reducción progresiva de velocidad',true,'¿Es preferible reducir la velocidad de forma progresiva cuando se anticipa un obstáculo?','Sí. La anticipación permite una frenada más suave y previsible.'],['Aceleración progresiva',true,'¿Es adecuado acelerar de forma progresiva cuando las condiciones lo permiten?','Sí. Un manejo suave favorece el control del vehículo.'],['Cruce con vehículo en sentido contrario',true,'¿Deben ambos vehículos conservar su trayectoria y separación lateral?','Sí. Mantener el carril y una separación segura ayuda a evitar conflictos.'],['Vehículos que se aproximan',true,'¿Debe el conductor observar la aproximación del vehículo contrario?','Sí. Debe mantener una trayectoria segura y adaptar la velocidad.'],['Aumento de la distancia de seguimiento',true,'¿Ayuda dejar más espacio cuando el tráfico lo permite?','Sí. Una mayor separación aporta margen de reacción y frenado.'],['Tráfico en carriles contiguos',true,'¿Debe el coche azul observar al vehículo del carril contiguo antes de cambiarse?','Sí. Debe comprobar espejos y ángulos muertos antes de desplazarse.'],['Distancia que disminuye',false,'¿Debe mantener la misma velocidad si se acerca demasiado al vehículo precedente?','No. Debe adaptar su velocidad y recuperar una separación suficiente.'],
['Ciclista en la calzada',true,'¿Es adecuado esperar detrás del ciclista hasta que haya espacio para adelantar con seguridad?','Sí. Mantén separación y adelanta solo cuando puedas hacerlo sin peligro.'],
['Semáforo en rojo',true,'¿Debe el coche detenerse antes de la línea cuando el semáforo está en rojo?','Sí. El vehículo debe detenerse ante la línea de detención.'],
['Circulación con lluvia',true,'¿Es adecuado aumentar la distancia de seguridad cuando llueve?','Sí. La lluvia reduce la adherencia y puede aumentar la distancia de frenado.'],
['Obras en la calzada',true,'¿Debe el conductor reducir la velocidad ante el estrechamiento por obras?','Sí. Hay que adaptar la velocidad y seguir la señalización temporal.'],
['Visibilidad reducida por niebla',true,'¿Conviene mantener mayor separación con niebla?','Sí. La separación y la velocidad deben ajustarse a la visibilidad disponible.'],
['Ceder el paso en una intersección',true,'¿Debe esperar el coche azul a que pase el vehículo de la vía transversal?','Sí. Debe ceder el paso al vehículo que circula por la vía prioritaria.'],
['Paso a nivel cerrado',true,'¿Debe detenerse el coche antes de la barrera bajada?','Sí. No debe entrar en el paso mientras la barrera impida el paso.'],
['Obstáculo en el carril',true,'¿Es prudente reducir la velocidad y detenerse si no puede esquivar el obstáculo con seguridad?','Sí. Debe evaluar el entorno y evitar una maniobra peligrosa.'],
['Vehículo averiado en el arcén',true,'¿Debe aumentar la precaución al aproximarse a un vehículo averiado?','Sí. Debe adaptar la velocidad y dejar espacio cuando pueda hacerlo sin peligro.'],
['Paso de peatones con tráfico detenido',true,'¿Conviene reducir la velocidad cuando un vehículo detenido oculta un paso de peatones?','Sí. Podría haber una persona cruzando fuera de su campo de visión.'],
['Señal temporal de obras',true,'¿Debe seguirse la señalización temporal de una obra?','Sí. Debe atender a las señales y adaptar la conducción a la situación.'],
['Detención ante una cola',true,'¿Es adecuado anticipar la frenada al acercarse a una retención?','Sí. Una reducción progresiva ayuda a conservar margen con el tráfico posterior.'],
['Carretera con nieve',true,'¿Es conveniente reducir la velocidad en una calzada nevada?','Sí. La nieve puede reducir la adherencia y exige movimientos suaves.'],
['Charco junto a la trayectoria',true,'¿Es prudente adaptar la velocidad al acercarse al agua acumulada?','Sí. El agua puede reducir la adherencia y ocultar irregularidades.'],
['Intersección sin espacio de salida',true,'¿Debe esperar fuera del cruce si el tráfico podría obligarlo a bloquearlo?','Sí. No debe entrar cuando pueda quedar detenido obstruyendo la circulación transversal.'],
['Seguir a un ciclista',true,'¿Debe conservar separación mientras espera para adelantar al ciclista?','Sí. Mantén distancia y espera hasta poder adelantar de forma segura.'],
['Incorporación con espacio',true,'Si el carril está libre y hay espacio suficiente, ¿puede incorporarse señalizando y sin poner en peligro a nadie?','Sí. Debe observar, señalizar y adaptar la velocidad al tráfico.'],
['Incorporación detrás de otro vehículo',true,'¿Debe ceder el paso al vehículo que ya circula por la vía?','Sí. Quien se incorpora debe asegurarse de que puede hacerlo sin peligro.'],
['Salida por carril de deceleración',true,'¿Debe señalizar y utilizar el carril de salida para decelerar cuando exista?','Sí. Accede al carril de deceleración desde su inicio y adapta allí la velocidad.'],
['Ciclista y tráfico de frente',false,'¿Puede adelantar al ciclista invadiendo el carril contrario si se aproxima otro vehículo?','No. Debe esperar a disponer de visibilidad y espacio suficientes para adelantar sin peligro.'],
['Seguimiento antes de adelantar',true,'¿Conviene mantener separación detrás de otro vehículo mientras se espera una oportunidad segura?','Sí. La separación permite reaccionar y observar mejor la vía.'],
['Semáforo ámbar fijo',true,'Si puede detenerse con seguridad ante la luz amarilla fija, ¿debe hacerlo?','Sí. Debe detenerse salvo que se encuentre tan cerca que no pueda hacerlo con seguridad suficiente.'],
['Semáforo ámbar intermitente',true,'¿Debe extremar la precaución y respetar las demás señales?','Sí. La luz amarilla intermitente exige precaución y no concede prioridad.'],
['Semáforo apagado',true,'Si el semáforo no funciona, ¿debe atender a las demás señales y reglas de prioridad?','Sí. Las restantes señales y las reglas aplicables siguen vigentes.'],
['Señal de peligro por peatones',true,'¿Debe moderar la velocidad ante una señal de peligro por peatones?','Sí. Debe adaptar la velocidad y estar preparado para reaccionar.'],
['Señal de obras y conos',true,'¿Debe obedecer la señalización temporal y prestar atención a los trabajadores?','Sí. La señalización temporal organiza la circulación durante las obras.'],
['Vía con hielo',true,'¿Debe reducir la velocidad y evitar maniobras bruscas sobre hielo?','Sí. La adherencia puede ser muy baja y las maniobras deben ser suaves.'],
['Viento lateral',true,'¿Debe sujetar el volante y adaptar la velocidad si hay fuertes rachas laterales?','Sí. Las rachas pueden desplazar el vehículo, especialmente en zonas expuestas.'],
['Paso estrecho señalizado',true,'Si una señal le obliga a ceder el paso en un estrechamiento, ¿debe esperar cuando viene otro vehículo?','Sí. Debe respetar la prioridad señalizada y dejar espacio suficiente.'],
['Curvas peligrosas señalizadas',true,'¿Debe adaptar la velocidad antes de entrar en una sucesión de curvas?','Sí. Debe ajustar la velocidad a la visibilidad y al trazado de la vía.'],
['Velocidad limitada',true,'¿Debe respetar el límite indicado y reducir más si las circunstancias lo requieren?','Sí. El límite máximo no sustituye la adaptación a las condiciones de la vía.'],
['Pavimento deslizante',true,'¿Debe extremar la precaución y evitar frenadas bruscas ante esta señal?','Sí. La adherencia puede disminuir y debe adaptar la velocidad.'],
['Giro y peatón cruzando',true,'Al girar para entrar en otra vía, ¿debe dejar cruzar al peatón?','Sí. El peatón que cruza la vía a la que se accede tiene prioridad, incluso sin paso señalizado.'],
['Giro ante un paso de peatones',true,'¿Debe esperar a que el peatón termine de cruzar antes de girar?','Sí. Debe ceder el paso al peatón y completar el giro cuando sea seguro.'],
['Giro con ciclista próximo',true,'Si va a girar y hay un ciclista próximo cuya trayectoria cruza, ¿debe cederle el paso?','Sí. Al girar para entrar en otra vía debe respetar la prioridad del ciclista próximo.'],
['Ambulancia en servicio urgente',true,'¿Debe facilitar el paso a la ambulancia que se aproxima con señales especiales?','Sí. Adopta las medidas adecuadas, normalmente apartándote a la derecha o deteniéndote si es preciso.'],
['Vehículo prioritario en emergencia',false,'¿Debe acelerar para impedir el paso al vehículo de emergencia?','No. Debe facilitar su paso sin crear peligro para los demás usuarios.'],
['Estacionamiento marcha atrás',true,'¿Debe realizar la maniobra despacio y comprobando que no crea peligro?','Sí. La marcha atrás debe ser lenta, advertida y limitada al recorrido indispensable.'],
['Marcha atrás con un peatón detrás',true,'¿Debe detener la maniobra si se aproxima una persona?','Sí. Debe detenerse si lo exige la seguridad y desistir de la maniobra si es necesario.'],
['Salida pasada en autopista',false,'¿Debe dar marcha atrás por la autopista para recuperar una salida?','No. La marcha atrás está prohibida en autopistas y autovías. Continúa hasta una salida adecuada.']];scenes.forEach((s,i)=>{const o=document.createElement('option');o.value=i;o.textContent=s[0];$('visualScene').append(o)});let t=0,playing=false,raf=0,last=0;
function roadMarkup(n, t) {
let s='<rect width="360" height="220" fill="#a8c995"/>';if(n===0){s+='<path d="M-20 165 H125 A115 115 0 0 0 240 50 V-20" fill="none" stroke="#505a64" stroke-width="92"/><path d="M-20 165 H125 A115 115 0 0 0 240 50 V-20" fill="none" stroke="white" stroke-width="2"/><circle cx="125" cy="50" r="44" fill="#527e46"/>' }else if(n===6){s+='<path d="M0 110H360 M180 0V220" stroke="#505a64" stroke-width="48"/><circle cx="180" cy="110" r="65" fill="none" stroke="#505a64" stroke-width="46"/><circle cx="180" cy="110" r="42" fill="#709b60" stroke="white" stroke-width="2"/><path d="M245 110l-5 -12 12 3M180 45l-12 5 3 -12" fill="none" stroke="white" stroke-width="2"/>'}else if(n===7){s+='<rect y="65" width="360" height="90" fill="#505a64"/><path d="M0 110H160 M200 110H360" stroke="white" stroke-dasharray="12 8" stroke-width="2"/>';for(let y=68;y<155;y+=14)s+='<rect x="163" y="'+y+'" width="34" height="8" fill="white"/>'}else if(n===3||n===4||n===25||n===34||n===52||n===53||n===54){s+='<path d="M0 110H360 M202 0V220" stroke="#505a64" stroke-width="90"/><path d="M0 110H157 M247 110H360 M202 0V65 M202 155V220" stroke="white" stroke-width="2" stroke-dasharray="12 8"/><path d="M151 112V154" stroke="white" stroke-width="4" '+((n===4||n===25)?'stroke-dasharray="8 5"':'')+' '+([52,53,54].includes(n)?'visibility="hidden"':'')+'/>';s+=(n===34||n===52||n===53||n===54)?'':n===3?'<g transform="translate(143 180)"><path d="M-9 -15H9L15 -9V9L9 15H-9L-15 9V-9Z" fill="#b91c1c" stroke="white" stroke-width="2"/><text text-anchor="middle" y="3" font-size="8" fill="white">STOP</text></g>':'<path d="M128 165H158L143 191Z" fill="white" stroke="#b91c1c" stroke-width="4"/>'}else{s+='<rect y="65" width="360" height="90" fill="#505a64"/><path d="M0 110H360" stroke="white" stroke-width="2" stroke-dasharray="14 10"/>'}if(n>=36&&n<=38){s+='<rect y="155" width="360" height="44" fill="#505a64"/><path d="M0 155H360 M0 110H360" stroke="white" stroke-width="2" stroke-dasharray="14 10"/><path d="M40 89h30m-7-6 7 6-7 6M40 132h30m-7-6 7 6-7 6" fill="none" stroke="white" stroke-width="2"/>'}
if(n>=41&&n<=43){const color=n===41||(n===42&&Math.floor(t*8)%2===0)?'#fbbf24':'#534920';s+='<path d="M151 112V154" stroke="white" stroke-width="4"/><g transform="translate(143 173)"><rect x="-9" y="-20" width="18" height="46" rx="4" fill="#222"/><circle cy="-12" r="5" fill="#522525"/><circle cy="1" r="5" fill="'+color+'"/><circle cy="14" r="5" fill="#225533"/></g>'}
if(n>=44&&n<=51&&n!==48&&n!==50){const symbols={44:'🚶',45:'⚒',46:'❄',47:'↝',48:'↕',49:'∿',50:'50',51:'≈'};s+='<path d="M265 12l20 36h-40z" fill="white" stroke="#c82828" stroke-width="5"/><text x="265" y="41" text-anchor="middle" font-size="17">'+symbols[n]+'</text>'}
if(n===53){for(let x=184;x<=220;x+=9)s+='<rect x="'+x+'" y="160" width="5" height="32" fill="white"/>'}if(n===57)s+='<rect x="80" y="184" width="95" height="28" fill="none" stroke="white" stroke-width="2"/><rect x="20" y="184" width="45" height="20" rx="4" fill="#d7a43c"/><rect x="190" y="184" width="45" height="20" rx="4" fill="#c74444"/>';if(n===59)s+='<path d="M40 89h30m-7-6 7 6-7 6M40 132h30m-7-6 7 6-7 6" fill="none" stroke="white" stroke-width="2"/><rect x="235" y="15" width="95" height="32" rx="4" fill="#2267a7"/><text x="282" y="36" text-anchor="middle" fill="white" font-size="14">SALIDA →</text>';if(n===50)s+='<circle cx="265" cy="33" r="20" fill="white" stroke="#c82828" stroke-width="5"/><text x="265" y="39" text-anchor="middle" font-size="18" font-weight="bold">50</text>';
if(n===48)s+='<circle cx="265" cy="33" r="20" fill="white" stroke="#c82828" stroke-width="5"/><path d="M259 21v24m-5-5 5 5 5-5" fill="none" stroke="#222" stroke-width="3"/><path d="M271 45V21m-5 5 5-5 5 5" fill="none" stroke="#c82828" stroke-width="3"/><rect x="260" y="79" width="36" height="18" rx="5" fill="#d7a43c"/>';
if(n===26)s+='<path d="M170 58v100 M150 65h40 M150 155h40" stroke="#ddd" stroke-width="5"/><path d="M157 61v96" stroke="#d22" stroke-width="7" stroke-dasharray="16 10"/><path d="M158 60h27v100h-27" fill="none" stroke="#8b8175" stroke-width="4"/>';
if(n===27)s+='<path d="M230 145l12-28 15 28z" fill="#ed8734" stroke="#fff" stroke-width="3"/>';
if(n===28)s+='<g transform="translate(245 170)"><rect x="-18" y="-9" width="36" height="18" rx="5" fill="#c74444"/><path d="M-12 -7l6 14m-6 0 6-14" stroke="#ffdf4a" stroke-width="3"/></g>';
if(n===29){for(let y=68;y<155;y+=14)s+='<rect x="205" y="'+y+'" width="25" height="8" fill="white"/>';s+='<rect x="215" y="78" width="45" height="20" rx="4" fill="#d7a43c"/>'}
if(n===30)s+='<path d="M210 150l8-24 8 24zm35 0 8-24 8 24z" fill="#f97316" stroke="white" stroke-width="2"/><path d="M265 12l20 36h-40z" fill="white" stroke="#c82828" stroke-width="5"/><text x="265" y="41" text-anchor="middle" font-size="17">⚒</text>';
if(n===31||n===34)s+='<rect x="235" y="123" width="36" height="18" rx="5" fill="#d7a43c"/><rect x="290" y="123" width="36" height="18" rx="5" fill="#c74444"/>';
if(n===32)s+='<g fill="#fff"><circle cx="25" cy="25" r="3"/><circle cx="77" cy="55" r="3"/><circle cx="130" cy="20" r="3"/><circle cx="180" cy="65" r="3"/><circle cx="226" cy="26" r="3"/><circle cx="285" cy="55" r="3"/><circle cx="330" cy="22" r="3"/><circle cx="44" cy="190" r="3"/><circle cx="197" cy="185" r="3"/></g>';
if(n===33)s+='<path d="M210 120q20-10 38 0t38 0q-10 18-38 12t-38-12" fill="#74b8d2" opacity=".8"/>';
if(n===21){s+='<path d="M151 112V154" stroke="white" stroke-width="4"/><g transform="translate(143 173)"><rect x="-9" y="-20" width="18" height="46" rx="4" fill="#222"/><circle cy="-12" r="5" fill="#ef4444"/><circle cy="1" r="5" fill="#5c4b23"/><circle cy="14" r="5" fill="#225533"/></g>'}if(n===23){s+='<path d="M156 150l8-24 8 24zm35 0 8-24 8 24zm35 0 8-24 8 24z" fill="#f97316" stroke="white" stroke-width="2"/><path d="M265 12l20 36h-40z" fill="white" stroke="#c82828" stroke-width="5"/><text x="265" y="41" text-anchor="middle" font-size="17">⚒</text>'}if([1,10,11,12,18].includes(n))s+='<path d="M40 89h30m-7-6 7 6-7 6M40 132h30m-7-6 7 6-7 6" fill="none" stroke="white" stroke-width="2"/>';for(const p of DgtMotion.poses(n,t)){if(p.kind==='emergency'){s+='<g transform="translate('+p.x+' '+p.y+')"><rect x="-18" y="-9" width="36" height="18" rx="4" fill="white" stroke="#34495e"/><path d="M-9 0h18 M0 -6v12" stroke="#c82828" stroke-width="3"/><rect x="-5" y="-10" width="10" height="3" fill="'+(Math.floor(t*10)%2?'#3b82f6':'#bfdbfe')+'"/></g>';continue}if(p.kind==='cyclist'){s+='<g transform="translate('+p.x+' '+p.y+')"><circle cx="-9" cy="0" r="6" fill="none" stroke="#192b3a" stroke-width="2"/><circle cx="9" cy="0" r="6" fill="none" stroke="#192b3a" stroke-width="2"/><path d="M-9 0l8-9 10 9H-3l-3-7m5-2 2-5" fill="none" stroke="#192b3a" stroke-width="2"/><circle cx="1" cy="-17" r="3" fill="#e1ae80"/></g>';continue}if(p.kind==='pedestrian'){s+='<g transform="translate('+p.x+' '+p.y+')"><circle r="6" fill="#f2b84b" stroke="#263648" stroke-width="2"/><path d="M-7 0H7" stroke="#263648" stroke-width="2"/></g>';continue}s+='<g transform="translate('+p.x+' '+p.y+') rotate('+p.a+')"><rect x="-18" y="-9" width="36" height="18" rx="5" fill="'+p.color+'"/><rect x="-7" y="-6" width="14" height="12" rx="2" fill="#b9e2f5"/><path d="M15 -6v3m0 6v3" stroke="#fff4b1" stroke-width="2"/></g>'}if(n===22)s+='<g stroke="#bce6ff" stroke-width="2"><path d="M25 25l-8 15 M65 20l-8 15 M105 32l-8 15 M150 18l-8 15 M195 27l-8 15 M240 18l-8 15 M285 30l-8 15 M330 20l-8 15 M35 170l-8 15 M90 180l-8 15 M145 170l-8 15 M205 180l-8 15 M260 170l-8 15 M320 180l-8 15"/></g>';if(n===24)s+='<rect width="360" height="220" fill="#e1e9ed" opacity=".45"/><path d="M0 50h110m40 0h150M20 86h170m30 0h140M0 175h150m20 0h180" fill="none" stroke="#fff" stroke-width="5" opacity=".65"/>';return s;
}

const questionFrames = {
  rain: [8, 0.55, 'Dos coches circulan por una calzada bajo la lluvia.'],
  redLight: [3, 0.9, 'Un coche se aproxima a una intersección con el semáforo en rojo.'],
  amberLight: [3, 0.9, 'Un coche se aproxima a una intersección con el semáforo en ámbar.'],
  oncoming: [15, 0.55, 'Dos coches circulan en sentidos opuestos por una carretera de doble sentido.'],
  stop: [3, 0.9, 'Un coche azul se aproxima a una línea de detención junto a una señal de STOP.'],
  crosswalk: [7, 0.37, 'Una persona cruza por un paso de peatones delante de un coche azul.'],
  adjacentLane: [10, 0.54, 'Dos coches circulan a la misma altura en carriles contiguos del mismo sentido.'],
  followingDistance: [8, 0.55, 'Un coche azul sigue a otro vehículo en el mismo carril, con espacio entre ambos.'],
  blindCurve: [0, 0.66, 'El coche azul ocupa el carril contrario al acercarse a una curva. Hay un coche rojo en sentido contrario.'],
  roundabout: [6, 0.55, 'Dos coches circulan dentro de una glorieta con cuatro accesos.'],
  passing: [10, 0.4, 'El coche azul circula en el carril izquierdo y está adelantando a un coche amarillo.'],
  closeFollower: [9, 0.94, 'Dos coches circulan en el mismo carril, con poca separación entre ellos.'],
  returnLane: [10, 0.79, 'El coche azul ya está por delante del amarillo y sigue en el carril izquierdo.'],
  yield: [4, 0.46, 'Un coche azul se aproxima a una señal de ceda el paso mientras otro coche atraviesa la intersección.']
};

const extraScenes = {
  cyclist: ['Un coche se aproxima por detrás a una bicicleta que circula por la derecha.', '<circle cx="238" cy="135" r="10"/><circle cx="268" cy="135" r="10"/><path d="M238 135l12-16 18 16h-19l-7-12m8-4 5-9m-4 0h9" fill="none" stroke="#1b2835" stroke-width="3"/><circle cx="253" cy="105" r="5" fill="#e1ae80"/><path d="M253 110l-3 10" stroke="#1b2835" stroke-width="4"/>'],
  works: ['Un coche se acerca a conos y una señal de obras que estrechan la calzada.', '<path d="M218 150l8-24 8 24zm35 0 8-24 8 24zm35 0 8-24 8 24z" fill="#f97316" stroke="white" stroke-width="2"/><path d="M265 12l20 36h-40z" fill="white" stroke="#c82828" stroke-width="5"/><text x="265" y="41" text-anchor="middle" font-size="17">⚒</text>'],
  fog: ['Dos coches circulan con niebla y visibilidad reducida.', '<rect width="360" height="220" fill="#e1e9ed" opacity=".58"/><g stroke="#fff" stroke-width="5" opacity=".65"><path d="M0 50h110m40 0h150M20 86h170m30 0h140M0 175h150m20 0h180"/></g>'],
  snow: ['Dos coches circulan por una calzada nevada.', '<rect width="360" height="220" fill="#e9f4f8" opacity=".25"/><g fill="#fff"><circle cx="25" cy="25" r="3"/><circle cx="77" cy="55" r="3"/><circle cx="130" cy="20" r="3"/><circle cx="180" cy="65" r="3"/><circle cx="226" cy="26" r="3"/><circle cx="285" cy="55" r="3"/><circle cx="330" cy="22" r="3"/><circle cx="44" cy="190" r="3"/><circle cx="197" cy="185" r="3"/><circle cx="310" cy="186" r="3"/></g>'],
  obstacle: ['Un coche se aproxima a un obstáculo situado en su carril.', '<path d="M260 143l10-25 16 25z" fill="#ed8734" stroke="#fff" stroke-width="3"/>'],
  leaves: ['Hojas mojadas sobre la calzada delante de dos coches bajo la lluvia.', '<g fill="#ae722c"><ellipse cx="225" cy="135" rx="8" ry="3" transform="rotate(25 225 135)"/><ellipse cx="270" cy="126" rx="8" ry="3" transform="rotate(-20 270 126)"/><ellipse cx="303" cy="140" rx="8" ry="3"/></g><path d="M25 25l-8 15 M105 32l-8 15 M195 27l-8 15 M285 30l-8 15" stroke="#bce6ff" stroke-width="3"/>'],
  queue: ['Un coche se aproxima a una fila de vehículos en el mismo carril.', '<g fill="#b85d45"><rect x="240" y="123" width="36" height="18" rx="5"/><rect x="292" y="123" width="36" height="18" rx="5"/></g>'],
  curve: ['Un coche azul se aproxima a una curva por su carril.', ''],
  roundaboutEntry: ['Un coche azul se acerca a la entrada de una glorieta mientras otro circula dentro.', '<g transform="translate(40 110)"><rect x="-18" y="-9" width="36" height="18" rx="5" fill="#237ac9"/><rect x="-7" y="-6" width="14" height="12" rx="2" fill="#b9e2f5"/></g>'],
  blockedCrosswalk: ['Un vehículo detenido oculta parcialmente un paso de peatones al coche que se aproxima.', '<g transform="translate(212 88)"><rect x="-24" y="-10" width="48" height="20" rx="4" fill="#d7a43c"/></g>'],
  narrow: ['Dos coches se acercan en sentidos opuestos por una carretera estrecha.', ''],
  puddle: ['Dos coches circulan bajo la lluvia junto a charcos sobre la calzada.', '<path d="M210 120q20-10 38 0t38 0q-10 18-38 12t-38-12M290 140q18-10 40 0q-10 13-40 0" fill="#74b8d2" opacity=".8"/><path d="M25 25l-8 15 M105 32l-8 15 M195 27l-8 15 M285 30l-8 15" stroke="#bce6ff" stroke-width="3"/>']
};

function extraQuestionImage(key) {
  const entry = Object.hasOwn(extraScenes, key) ? extraScenes[key] : undefined;
  if (!entry) return null;
  let scene = 8;
  let time = 0.55;
  if (key === 'curve') { scene = 0; time = 0; }
  if (key === 'roundaboutEntry') { scene = 6; time = 0.55; }
  if (key === 'blockedCrosswalk') { scene = 7; time = 0.37; }
  if (key === 'narrow') { scene = 15; time = 0.55; }
  let markup = roadMarkup(scene, time);
  if (key === 'curve') {
    markup = markup.replace(/<g transform="translate\(105 187\)[\s\S]*?<\/g>/, '');
  }
  if (key === 'roundaboutEntry') {
    markup = markup.replace(/<g transform="translate\([^)]+\) rotate\([^)]+\)"><rect x="-18"[\s\S]*?<\/g>/, '');
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'question-image');
  svg.setAttribute('viewBox', '0 0 360 220');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', entry[0]);
  svg.innerHTML = markup + entry[1];
  return svg;
}

function questionImage(key) {
  const extra = extraQuestionImage(key);
  if (extra) return extra;
  const frame = Object.hasOwn(questionFrames, key) ? questionFrames[key] : undefined;
  if (!frame) return null;
  const [scene, time, description] = frame;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'question-image');
  svg.setAttribute('viewBox', '0 0 360 220');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', description);
  let markup = roadMarkup(scene, time);
  if (key === 'rain') {
    markup += '<g stroke="#bce6ff" stroke-width="2" opacity=".8"><path d="M25 25l-8 15 M65 20l-8 15 M105 32l-8 15 M150 18l-8 15 M195 27l-8 15 M240 18l-8 15 M285 30l-8 15 M330 20l-8 15 M35 170l-8 15 M90 180l-8 15 M145 170l-8 15 M205 180l-8 15 M260 170l-8 15 M320 180l-8 15"/></g>';
  }
  if (key === 'redLight' || key === 'amberLight') {
    markup = markup.replace(/<g transform="translate\(143 180\)">[\s\S]*?<\/g>/, '');
    const red = key === 'redLight' ? '#ef4444' : '#522525';
    const amber = key === 'amberLight' ? '#fbbf24' : '#5c4b23';
    markup += '<g transform="translate(143 173)"><rect x="-9" y="-20" width="18" height="46" rx="4" fill="#222"/><circle cy="-12" r="5" fill="' + red + '"/><circle cy="1" r="5" fill="' + amber + '"/><circle cy="14" r="5" fill="#225533"/></g>';
  }
  svg.innerHTML = markup;
  return svg;
}

function draw() {
  $('visualRoad').innerHTML = roadMarkup(+$('visualScene').value, t);
  $('visualBar').style.width = t * 100 + '%';
}
function pause(){playing=false;cancelAnimationFrame(raf);$('visualPlay').textContent=t>=1?'Repetir':t>0?'Continuar':'Reproducir'}function reset(){pause();t=0;last=0;$('visualPlay').textContent='Reproducir';$('visualPrompt').textContent=scenes[+$('visualScene').value][2];$('visualFeedback').textContent='';draw()}function tick(now){if(!playing)return;if($('visual').hidden){pause();return}if(last)t=Math.min(1,t+(now-last)/6000*+$('visualSpeed').value);last=now;draw();if(t>=1)pause();else raf=requestAnimationFrame(tick)}$('visualPlay').onclick=()=>{if(playing){pause();return}if(t>=1)reset();playing=true;last=0;$('visualPlay').textContent='Pausar';raf=requestAnimationFrame(tick)};$('visualReset').onclick=reset;$('visualScene').onchange=reset;let hook=null;function answer(v){const i=+$('visualScene').value;const s=scenes[i];const ok=v===s[1];let extra='';try{extra=hook?hook(i,ok)||'':''}catch{}$('visualFeedback').textContent=(ok?'¡Correcto! ':'Respuesta incorrecta. ')+s[3]+extra}$('visualYes').onclick=()=>answer(true);$('visualNo').onclick=()=>answer(false);reset();
return { questionImage, onAnswer: (fn) => { hook = fn; }, count: scenes.length };
})();