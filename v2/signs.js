// Catálogo de señales de circulación.
// Códigos y nombres: Catálogo oficial de señales verticales (RGC, anexo I).
// Imágenes: dibujos oficiales en SVG de Wikimedia Commons, sin modificar, en v2/signs/ (dominio público, salvo 5 con licencia CC BY-SA: llevan `credit`).
// Origen y licencia de cada archivo: docs/senales-origen.json. Las explicaciones son originales de esta app.
const DgtSigns = (() => {
  // [código, nombre oficial, grupo, significado, crédito (solo si la imagen no es de dominio público)]
  const RAW = [
    ["R-1", "Ceda el paso", "prioridad",
      "Obliga a ceder el paso a los vehículos de la vía en la que vas a entrar. Si hace falta, detente."],
    ["R-2", "Detención obligatoria o stop", "prioridad",
      "Debes detenerte siempre ante la línea de detención (o antes de entrar en el cruce) y ceder el paso, aunque no veas tráfico."],
    ["R-3", "Calzada con prioridad", "prioridad",
      "Tienes prioridad de paso en los cruces que encuentres hasta que otra señal te indique el fin de esta prioridad."],
    ["R-4", "Fin de prioridad", "prioridad",
      "Termina la prioridad que daba la señal de calzada con prioridad: desde aquí rigen las normas generales de cada cruce."],
    ["R-5", "Prioridad del sentido contrario", "prioridad",
      "En un paso estrecho, los vehículos que vienen de frente tienen prioridad: debes esperar a que pasen antes de entrar."],
    ["R-6", "Prioridad respecto al sentido contrario", "prioridad",
      "En un paso estrecho tienes prioridad sobre los vehículos que vienen de frente, que deben esperarte."],
    ["P-1", "Intersección con prioridad", "peligro",
      "Se aproxima un cruce con otra vía cuyos usuarios deben ceder el paso. Tienes prioridad, pero modera la velocidad."],
    ["P-2", "Intersección con prioridad de la derecha", "peligro",
      "Se aproxima un cruce sin señales de prioridad: normalmente cede el paso quien tenga un vehículo acercándose por su derecha."],
    ["P-3", "Semáforos", "peligro",
      "Se aproxima un tramo regulado con semáforos que podrías no ver a tiempo. Prepárate para obedecerlos."],
    ["P-4", "Glorieta", "peligro",
      "Se aproxima una glorieta o intersección con circulación giratoria. Reduce y cede según las normas de la glorieta."],
    ["P-7", "Paso a nivel con barreras", "peligro",
      "Se aproxima un paso a nivel con barreras. Si están bajando o bajadas, no cruces: detente antes del paso."],
    ["P-13a", "Curva peligrosa hacia la derecha", "peligro",
      "Hay una curva peligrosa hacia la derecha. Reduce la velocidad antes de entrar y mantente en tu carril."],
    ["P-13b", "Curva peligrosa hacia la izquierda", "peligro",
      "Hay una curva peligrosa hacia la izquierda. Reduce la velocidad antes de entrar y mantente en tu carril."],
    ["P-14a", "Curvas peligrosas hacia la derecha", "peligro",
      "Siguen varias curvas peligrosas, la primera hacia la derecha. Reduce la velocidad antes de la primera."],
    ["P-15a", "Resalte", "peligro",
      "Hay un resalto en la calzada. Reduce la velocidad para no perder el control ni dañar el vehículo."],
    ["P-15b", "Badén", "peligro",
      "Hay una depresión en la calzada (badén), a veces con agua. Reduce la velocidad antes de pasar."],
    ["P-16a", "Bajada con fuerte pendiente", "peligro",
      "Empieza una bajada con fuerte pendiente. Usa marchas cortas y el freno motor para no sobrecalentar los frenos."],
    ["P-16b", "Subida con fuerte pendiente", "peligro",
      "Empieza una subida con fuerte pendiente. Elige una marcha adecuada y mantén la distancia con el vehículo de delante."],
    ["P-17", "Estrechamiento de calzada", "peligro",
      "La calzada se estrecha. Observa el tráfico, adapta la velocidad y respeta quién tiene prioridad en el paso."],
    ["P-18", "Obras", "peligro",
      "Hay obras en la vía o junto a ella. Reduce la velocidad: puede haber operarios, maquinaria y cambios en la calzada."],
    ["P-19", "Pavimento deslizante", "peligro",
      "El suelo puede tener poca adherencia (aceite, barro, hojas, hielo…). Evita frenazos y volantazos y reduce la velocidad."],
    ["P-20b", "Peatones", "peligro",
      "Es probable que haya peatones en la calzada o cerca de ella. Reduce la velocidad y prevé que puedan cruzar."],
    ["P-21a", "Niños", "peligro",
      "Hay un lugar frecuentado por niños (colegio, parque…). Reduce la velocidad y extrema la atención."],
    ["P-22b", "Ciclistas", "peligro",
      "Es frecuente encontrar ciclistas en la calzada. Reduce la velocidad y, al adelantarlos, deja espacio lateral suficiente."],
    ["P-23", "Paso de animales domésticos o ganado", "peligro",
      "Pueden cruzar la calzada animales domésticos o ganado. Reduce la velocidad y vigila los márgenes."],
    ["P-24", "Paso de animales en libertad", "peligro",
      "Pueden cruzar la calzada animales salvajes, sobre todo al amanecer y al anochecer. Reduce la velocidad y vigila los márgenes."],
    ["P-25", "Circulación en los dos sentidos", "peligro",
      "Una calzada de sentido único pasa a doble sentido (o hay tráfico en ambos sentidos). Mantén tu derecha."],
    ["P-26", "Desprendimiento", "peligro",
      "Pueden caer piedras o tierra a la calzada. No te detengas en el tramo y vigila la calzada por si hay obstáculos."],
    ["P-29", "Viento transversal", "peligro",
      "Puede soplar viento fuerte desde el lateral. Sujeta bien el volante y ten cuidado al cruzarte con camiones o salir de un túnel."],
    ["P-34", "Presencia de hielo o nieve", "peligro",
      "Puede haber hielo o nieve en la calzada. Reduce la velocidad, conduce con suavidad y aumenta la distancia de seguridad."],
    ["P-50", "Otros peligros", "peligro",
      "Advierte de un peligro que no tiene señal propia. Reduce la velocidad y presta atención a lo que indique el panel inferior."],
    ["R-100", "Circulación prohibida", "prohibicion",
      "Prohíbe la circulación a todo tipo de vehículos en ambos sentidos."],
    ["R-101", "Entrada prohibida", "prohibicion",
      "Prohíbe entrar a todos los vehículos: esa vía es de sentido contrario o está cerrada para ti."],
    ["R-301", "Velocidad máxima", "prohibicion",
      "Prohíbe superar la velocidad (en km/h) que indica la señal, desde el lugar donde está colocada."],
    ["R-302", "Giro a la derecha prohibido", "prohibicion",
      "Prohíbe girar a la derecha en el cruce donde está colocada."],
    ["R-303", "Giro a la izquierda prohibido", "prohibicion",
      "Prohíbe girar a la izquierda en el cruce donde está colocada."],
    ["R-304", "Cambio de sentido prohibido", "prohibicion",
      "Prohíbe dar la vuelta para circular en sentido contrario en ese punto."],
    ["R-305", "Adelantamiento prohibido", "prohibicion",
      "Prohíbe adelantar a vehículos de motor de más de dos ruedas. Sí puedes adelantar a motos de dos ruedas, bicicletas y ciclomotores, con precaución."],
    ["R-306", "Adelantamiento prohibido para camiones", "prohibicion",
      "Prohíbe adelantar a los camiones de más de 3.500 kg de masa máxima autorizada (a otros vehículos de motor que no sean de dos ruedas). El resto de vehículos puede adelantar si es seguro."],
    ["R-307", "Parada y estacionamiento prohibido", "prohibicion",
      "Prohíbe detenerte y estacionar en ese lado de la vía, salvo que lo exijan la circulación o una emergencia."],
    ["R-308", "Estacionamiento prohibido", "prohibicion",
      "Prohíbe estacionar en ese lado de la vía. Sí puedes hacer una parada breve, por ejemplo para subir o bajar personas."],
    ["R-400a", "Sentido obligatorio: a la derecha", "obligacion",
      "Obliga a seguir en la dirección de la flecha: solo puedes girar a la derecha.",
      {"autor":"Gigillo83","licencia":"CC BY-SA 3.0","url":"https://creativecommons.org/licenses/by-sa/3.0"}],
    ["R-400b", "Sentido obligatorio: a la izquierda", "obligacion",
      "Obliga a seguir en la dirección de la flecha: solo puedes girar a la izquierda.",
      {"autor":"Gigillo83","licencia":"CC BY-SA 3.0","url":"https://creativecommons.org/licenses/by-sa/3.0"}],
    ["R-400c", "Sentido obligatorio: de frente", "obligacion",
      "Obliga a seguir de frente: no puedes girar en el siguiente cruce.",
      {"autor":"Gigillo83","licencia":"CC BY-SA 3.0","url":"https://creativecommons.org/licenses/by-sa/3.0"}],
    ["R-402", "Sentido obligatorio en glorieta", "obligacion",
      "Obliga a circular por la glorieta en el sentido de las flechas (en España, contrario a las agujas del reloj).",
      {"autor":"Majafego","licencia":"CC BY-SA 4.0","url":"https://creativecommons.org/licenses/by-sa/4.0"}],
    ["R-500", "Fin de prohibiciones", "fin",
      "Termina todas las prohibiciones impuestas antes por señales de prohibición.",
      {"autor":"Gigillo83","licencia":"CC BY-SA 3.0","url":"https://creativecommons.org/licenses/by-sa/3.0"}],
    ["R-501", "Fin de la limitación de velocidad", "fin",
      "Termina la limitación de velocidad que indicaba la señal anterior; vuelve a regir el límite general de la vía."],
    ["S-1", "Autopista", "indicacion",
      "Indica el inicio de una autopista: no pueden circular peatones, ciclistas, ciclomotores ni vehículos que no alcancen 60 km/h."],
    ["S-3", "Vía reservada para automóviles", "indicacion",
      "Indica una vía solo para automóviles: no pueden circular peatones, ciclos, ciclomotores ni vehículos de tracción animal."],
    ["S-5", "Túnel", "indicacion",
      "Indica la entrada a un túnel: enciende las luces de cruce, mantén la distancia y no te detengas sin necesidad."],
    ["S-13", "Situación de un paso para peatones", "indicacion",
      "Indica dónde hay un paso para peatones. Debes ceder el paso a quien lo cruce o vaya a cruzarlo."],
    ["S-17", "Estacionamiento", "indicacion",
      "Indica un lugar donde se permite estacionar."],
    ["S-23", "Hospital", "indicacion",
      "Indica la proximidad de un hospital o centro sanitario: evita ruidos innecesarios."],
  ];
  const S = RAW.map(([code, name, group, meaning, credit]) => (credit ? { code, name, group, meaning, credit } : { code, name, group, meaning }));

  const ALL_GROUPS = [
    ["prioridad", "Prioridad", "RGC art. 145"],
    ["peligro", "Peligro", "RGC art. 144"],
    ["prohibicion", "Prohibición", "RGC art. 145"],
    ["obligacion", "Obligación", "RGC art. 145"],
    ["fin", "Fin de prohibición", "RGC art. 145"],
    ["indicacion", "Indicación", "RGC art. 146"],
  ];
  // solo los grupos que tienen alguna señal
  const GROUPS = ALL_GROUPS.filter((g) => S.some((s) => s.group === g[0]));
  const groupName = (g) => (ALL_GROUPS.find((x) => x[0] === g) || [0, g])[1];
  const refOf = (s) => ALL_GROUPS.find((x) => x[0] === s.group)[2] + " y anexo I (catálogo de señales): " + s.code;
  const byCode = (code) => S.find((s) => s.code === code) || null;

  // Imagen oficial de la señal (archivo SVG sin modificar).
  function svg(code, label) {
    const s = byCode(code);
    if (!s) return "";
    const text = label || s.code + ": " + s.name;
    return `<img class="sign-svg" src="signs/${s.code}.svg" alt="${text}" width="100" height="100" decoding="async">`;
  }

  // ---- preguntas "¿qué significa esta señal?" generadas desde el catálogo ----
  const BASE_ID = 1000;
  function questions(group) {
    return S.map((s, i) => ({ s, i }))
      .filter(({ s }) => !group || s.group === group)
      .map(({ s, i }) => {
        const mates = S.filter((o) => o.group === s.group && o.name !== s.name);
        const pool = mates.length >= 2 ? mates : S.filter((o) => o.name !== s.name);
        const at = pool.findIndex((o) => S.indexOf(o) > i);
        const start = at < 0 ? 0 : at;
        const wrong = [pool[start % pool.length], pool[(start + 1) % pool.length]];
        const correct = (i * 7 + 1) % 3;
        const options = [];
        const names = [];
        let w = 0;
        for (let k = 0; k < 3; k++) {
          if (k === correct) {
            options.push(s.name);
            names.push(null);
          } else {
            options.push(wrong[w].name);
            names.push("Ese nombre corresponde a otra señal (" + wrong[w].code + "), no a esta.");
            w++;
          }
        }
        return {
          id: BASE_ID + i + 1,
          topic: "Señales (catálogo)",
          question: "¿Qué significa esta señal?",
          options,
          correct,
          why: s.code + ": " + s.name + ". " + s.meaning,
          reference: refOf(s),
          illustration: "sign:" + s.code,
          whyNot: names,
        };
      });
  }

  const creditText = (s) => (s.credit ? "Imagen: " + s.credit.autor + " (Wikimedia Commons), " + s.credit.licencia : "");

  // ---- juego de emparejar: n señales distintas y sus nombres en otro orden ----
  const shuffle = (arr, rng) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  // opts: { n, group, mixed, weight(code) }. mixed = señales de grupos distintos (máx. ceil(n/3) por grupo);
  // si no, todas del mismo grupo (el indicado o uno al azar con suficientes señales).
  function matchRound(rng, opts) {
    rng = rng || Math.random;
    const { n = 6, group = "", mixed = false, weight = () => 1 } = opts || {};
    const distinct = (list) => new Set(list.map((s) => s.name)).size;
    let pool = group ? S.filter((s) => s.group === group) : S;
    if (!group && !mixed) {
      const ok = GROUPS.map((g) => g[0]).filter((g) => distinct(S.filter((s) => s.group === g)) >= n);
      if (ok.length) {
        const pick = ok[Math.floor(rng() * ok.length)];
        pool = S.filter((s) => s.group === pick);
      }
    }
    const cap = mixed && !group ? Math.ceil(n / 3) : n;
    const w = (s) => Math.max(0.1, weight(s.code));
    const left = shuffle(pool, rng);
    const picked = [];
    const names = new Set();
    const perGroup = {};
    while (picked.length < n && left.length) {
      const total = left.reduce((t, s) => t + w(s), 0);
      let r = rng() * total;
      let k = 0;
      for (; k < left.length - 1; k++) {
        r -= w(left[k]);
        if (r <= 0) break;
      }
      const [s] = left.splice(k, 1);
      if (names.has(s.name) || (perGroup[s.group] || 0) >= cap) continue;
      names.add(s.name);
      perGroup[s.group] = (perGroup[s.group] || 0) + 1;
      picked.push(s);
    }
    return { signs: picked, names: shuffle(picked.map((s) => s.name), rng) };
  }

  const api = { list: S, creditText, matchRound, groups: GROUPS, groupName, refOf, byCode, svg, questions, BASE_ID };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  return api;
})();
