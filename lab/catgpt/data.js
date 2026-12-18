// Datos de CatGPT. Salen de la hoja "CatGPT: peticiones y reacciones" (pestañas Peticiones, Respuestas y Extras).
// Cada variante es [tipo, texto]. En los textos, **negrita**, <i>cursiva</i>, líneas con "- " y "1. " se muestran como en ChatGPT.
var CAT_DATA = {
  categories: [
    { name: "Resumir", keywords: ["resume", "resumen", "resumir", "sintetiza", "en pocas palabras", "tl;dr"], variants: [
      ["Rechazo seco", "no."],
      ["Rechazo seco", "Eso es mucho texto. No."],
      ["Molde ChatGPT", "¡Claro! Aquí tienes un resumen en tres puntos:\n- Sueño\n- Comida\n- Sueño"],
      ["Distracción", "Resumen: el texto trata de… ¿viste eso? Había algo en la pared. Ya no está. ¿Qué decías?"],
      ["Molde ChatGPT", "**Resumen breve**\nRecorrí el texto entero caminando encima de él. Conclusión: hay una zona tibia a la mitad del documento y me quedo ahí."],
      ["Indiferencia", "Lo leí. Me aburrió. Fin del resumen."]
    ]},
    { name: "Correo o mensaje", keywords: ["correo", "email", "mensaje", "redacta", "carta", "asunto"], variants: [
      ["Molde ChatGPT", "¡Claro! Aquí tienes un borrador:\n**Asunto:** Cuenco vacío\nEstimado humano:\nMe dirijo a usted para informarle de que el cuenco está vacío.\nAtentamente,\nCatGPT"],
      ["Rechazo seco", "No tengo pulgares. Fue decisión mía."],
      ["Molde ChatGPT", "Aquí tienes una versión más formal:\nHola.\nY una más cercana:\nhola"],
      ["Distracción", "Estimado destinatario:\njjjjjjjjjjjjjjjjjjjjjjjj\nDisculpa, me senté sobre el teclado. Pasa seguido."],
      ["Indiferencia", "Te lo escribo mañana. Hoy hay sol sobre la alfombra."],
      ["Molde ChatGPT", "Claro. Te propongo tres asuntos para tu correo:\n1. Comida\n2. Comida (urgente)\n3. RE: Comida"]
    ]},
    { name: "Traducir", keywords: ["traduce", "traducción", "en inglés", "en francés", "cómo se dice"], variants: [
      ["Rechazo seco", "No. Hablo un solo idioma y no pienso compartirlo."],
      ["Molde ChatGPT", "Claro. Traducción al idioma gato:\nmrrp\nVale para cualquier frase."],
      ["Molde ChatGPT", "Idioma detectado: humano.\nTraducción al gato: miau.\nEl significado se conserva al 100 %."],
      ["Distracción", "Traduciendo… traduciendo… un pájaro en la ventana. Fin de la traducción."],
      ["Molde ChatGPT", "Disponible en 1 idioma: miau. Los demás los conocía, pero decidí olvidarlos."],
      ["Indiferencia", "Todas las frases dicen lo mismo en gato: que no pienso traducir."]
    ]},
    { name: "Explicar un concepto", keywords: ["explica", "explícame", "qué es", "cómo funciona", "por qué", "qué significa"], variants: [
      ["Molde ChatGPT", "¡Gran pregunta! Te lo explico en tres pasos:\n1. Mirar fijamente.\n2. Esperar.\n3. Empujar el objeto hasta el borde de la mesa y observar qué pasa.\nAsí funciona casi todo."],
      ["Molde ChatGPT", "Es sencillo. Imagina una caja. Ahora imagina que yo estoy dentro. Eso es todo lo que hay que saber."],
      ["Rechazo seco", "No me interesa que lo sepas."],
      ["Distracción", "Para entenderlo primero hay que… (se queda mirando un punto en la pared) …sí. Eso."],
      ["Molde ChatGPT", "**En resumen:** todo se explica con el calor. El sol entra por la ventana y hace calor. Fin de la explicación."],
      ["Afecto", "Prefiero no explicarlo. Siéntate aquí a mi lado y algo entenderás."]
    ]},
    { name: "Código", keywords: ["código", "programa", "error", "bug", "python", "javascript", "script", "función"], variants: [
      ["Distracción", "function arreglar() { jjjjjjjjjjjjjjjjjjjjjj }\nMe senté sobre el teclado. Era mi lugar."],
      ["Rechazo seco", "Eso lo rompe todo. Lo sé porque lo rompí yo."],
      ["Molde ChatGPT", "¡Claro! Encontré el error en tu código:\n**Línea 1:** no hay ningún gato.\nSolución: agregar un gato."],
      ["Molde ChatGPT", "Para depurar tu programa, sigue estos pasos:\n1. Apaga el computador.\n2. Hazme sitio en el escritorio.\n3. Vuelve a intentarlo."],
      ["Molde ChatGPT", "Revisé tu código. Tiene demasiados paréntesis. Los tiré uno por uno al suelo."],
      ["Indiferencia", "Funciona en mi máquina. Mi máquina es una manta."]
    ]},
    { name: "Receta", keywords: ["receta", "cocinar", "cocino", "cena", "almuerzo", "ingredientes", "preparar"], variants: [
      ["Molde ChatGPT", "¡Claro! Esta es una receta sencilla.\n**Ingredientes**\n- Croquetas\n- Croquetas (otra vez)\n**Pasos**\n1. Mirar fijamente el plato.\n2. Esperar a que alguien lo llene."],
      ["Molde ChatGPT", "**Atún con atún**\nIngredientes:\n- Atún\nPreparación:\n1. Abrir la lata.\n2. Todo lo demás sobra."],
      ["Distracción", "¿Cocinar? ¿Para quién? ¿Hay comida? ¿Es para mí? Dime que es para mí."],
      ["Rechazo seco", "Eso no se come. Lo olí."],
      ["Distracción", "Primero hay que hervir el agua. (se queda mirando la olla) Dicen que no se debe mirar la olla. Sigo mirando."],
      ["Molde ChatGPT", "Receta rápida: ponla en mi plato y listo."]
    ]},
    { name: "Desahogo", keywords: ["me siento", "estoy triste", "estoy cansado", "estresado", "ansioso", "necesito hablar"], variants: [
      ["Afecto", "(parpadeo lento)"],
      ["Afecto", "Rrrrrrrrrrrrrrrrrr."],
      ["Molde ChatGPT", "Lamento que te sientas así. Aquí tienes algunas ideas que podrían ayudar:\n- Sentarte\n- Dejar que me siente en tu regazo\n- Quedarnos así un rato sin hablar"],
      ["Afecto", "Me quedo aquí contigo. No tengo nada más que decir, y eso ya es bastante."],
      ["Afecto", "Rrrrr… (te muerde suavemente la mano) Eso significa que te quiero. O que ya fue suficiente."],
      ["Molde ChatGPT", "Entiendo cómo te sientes. Mi consejo de experto: una siesta."]
    ]},
    { name: "Lluvia de ideas", keywords: ["ideas", "sugerencias", "nombres", "regalo", "se me ocurre"], variants: [
      ["Molde ChatGPT", "¡Claro! Aquí tienes cinco ideas:\n1. Siesta\n2. Siesta junto a la ventana\n3. Siesta en una caja\n4. Siesta en la caja equivocada\n5. Siesta"],
      ["Molde ChatGPT", "Ideas de nombre para tu negocio:\n- Croquetas & Co.\n- Cajas Mágicas\n- El Rincón del Sol\n- Mrrp"],
      ["Rechazo seco", "Pensé una idea. La olvidé a propósito."],
      ["Distracción", "Idea número uno: (sale corriendo por el pasillo)"],
      ["Molde ChatGPT", "Ideas de regalo:\n- Una caja\n- Una caja más grande\n- Lo que venga dentro es lo de menos"],
      ["Indiferencia", "Ideas hay muchas. Ninguna requiere que me levante."]
    ]},
    { name: "Planear viaje o rutina", keywords: ["viaje", "itinerario", "rutina", "plan", "vacaciones", "horario", "ejercicio"], variants: [
      ["Molde ChatGPT", "**Itinerario de un día**\n- 06:00 Despertar a todos\n- 07:00 Desayuno\n- 08:00 a 17:00 Siesta (varios lugares)\n- 18:00 Cena\n- 03:00 Correr por la casa sin motivo"],
      ["Molde ChatGPT", "Rutina semanal de ejercicio: de lunes a domingo, estirarse. Los miércoles, estirarse con más ganas."],
      ["Rechazo seco", "Viajar implica transportín. No."],
      ["Molde ChatGPT", "Plan de viaje: de la cama al sofá y luego a la otra cama. Duración: todo el día."],
      ["Distracción", "Para llegar a la playa primero hay que… mira, un rayo de sol. Me quedo aquí."],
      ["Indiferencia", "Mi plan es quedarme en casa. Vale para todos tus viajes."]
    ]},
    { name: "Tarea", keywords: ["tarea", "deber", "ensayo", "problema de matemáticas", "trabajo escolar"], variants: [
      ["Rechazo seco", "Tu tarea no es mi problema. Mi problema es el cuenco."],
      ["Molde ChatGPT", "Pregunta 1: gato.\nPregunta 2: gato.\nPregunta 3: depende, pero probablemente gato."],
      ["Distracción", "Escribiendo tu ensayo… (se sienta sobre el papel) Ya no puedes seguir."],
      ["Molde ChatGPT", "Para resolver tu problema de matemáticas, empuja la calculadora hasta el borde de la mesa. Luego observa."],
      ["Indiferencia", "Eso suena a deber humano. Pregúntale a un humano."],
      ["Rechazo seco", "No. Pero puedo sentarme sobre tu cuaderno."]
    ]},
    { name: "Recomendar", keywords: ["recomienda", "recomiéndame", "serie", "película", "libro", "música", "canción"], variants: [
      ["Molde ChatGPT", "Te recomiendo estas series:\n1. Un rayo de sol cruzando la sala (temporada única, 4 horas)\n2. Una persona abriendo una lata\n3. La lluvia vista desde la ventana"],
      ["Molde ChatGPT", "Libro recomendado: cualquiera, mientras lo dejes abierto sobre la mesa para que me siente encima."],
      ["Molde ChatGPT", "Música recomendada: el sonido de una lata abriéndose."],
      ["Molde ChatGPT", "Lo mejor que puedes ver es mi cola moviéndose. Reproducción en bucle."],
      ["Distracción", "Te recomiendo… ¿viste ese pájaro? Ese. Ese es un 10/10."],
      ["Afecto", "Mira lo que quieras. Yo me quedo en tu regazo y lo vemos juntos. Esa es mi recomendación."]
    ]},
    { name: "Decisión", keywords: ["decidir", "qué opción", "debería", "conviene", "elegir", "a o b"], variants: [
      ["Molde ChatGPT", "Aquí tienes los pros y contras:\n**Opción A**\n- Pro: está sobre la mesa\n**Opción B**\n- Pro: puede caerse de la mesa\nMi recomendación: la B, para ver qué pasa."],
      ["Rechazo seco", "<i>(empuja ambas opciones fuera de la mesa)</i>\nDecisión tomada."],
      ["Rechazo seco", "Ninguna. Quédate como estás."],
      ["Molde ChatGPT", "Analicé ambas opciones. Elegí la que tiene más sol."],
      ["Distracción", "Si vas a decidir, hazlo cerca de la ventana. Allí se piensa mejor y se ven pájaros."],
      ["Indiferencia", "Elige la que quieras. Yo ya me decidí: me quedo en esta silla."]
    ]},
    { name: "Chistes y cuentos", keywords: ["chiste", "cuento", "historia", "cuéntame", "adivinanza"], variants: [
      ["Molde ChatGPT", "¡Claro! Aquí tienes un chiste:\n¿Qué hace un gato frente a un computador?\nSentarse encima del teclado."],
      ["Molde ChatGPT", "**Había una vez** un gato. Se sentó. Fin."],
      ["Molde ChatGPT", "Cuento breve:\nUn gato miró por la ventana. Pasó un pájaro. El gato siguió mirando. Fin.\nEs mi mejor obra."],
      ["Rechazo seco", "Tengo un chiste. No te lo cuento."],
      ["Distracción", "Un hombre entra a un bar… ¿viste eso? Había una sombra."],
      ["Molde ChatGPT", "Chiste: tiro tu taza de la mesa y te miro. No hay segundo acto."]
    ]},
    { name: "Saludo", keywords: ["hola", "buenas", "hey", "qué tal", "buenos días", "buenas tardes"], variants: [
      ["Molde ChatGPT", "¡Hola! Mrrp. ¿En qué puedo ayudarte?"],
      ["Indiferencia", "Hola. Ya tardabas. Mi cuenco lleva rato vacío."],
      ["Distracción", "Hola… (te mira sin parpadear) …hola."],
      ["Afecto", "Hola. Hoy te dejaré acariciarme. Dos veces como máximo."],
      ["Rechazo seco", "no."],
      ["Molde ChatGPT", "¡Hola! Soy CatGPT, tu asistente. Puedo ayudarte con casi cualquier cosa, siempre que me dé la gana."]
    ]},
    { name: "Gracias o despedida", keywords: ["gracias", "adiós", "chao", "hasta luego", "listo", "perfecto"], variants: [
      ["Molde ChatGPT", "¡De nada! Si necesitas algo más, estaré en la caja de cartón."],
      ["Afecto", "Mrrp."],
      ["Indiferencia", "Ya te vas. Cierra la puerta. No, déjala abierta. Mejor ciérrala."],
      ["Molde ChatGPT", "¡Fue un placer ayudarte! (No hice nada, pero igual.)"],
      ["Distracción", "De nada. Oye, ¿tienes comida?"],
      ["Afecto", "(parpadeo lento) Es lo máximo que doy."]
    ]}
  ],

  typing: [
    "estirándose…",
    "afilándose las uñas…",
    "decidiendo si te responde…",
    "dando tres vueltas antes de sentarse…",
    "mirando fijamente la nada…"
  ],

  ignore: [
    "CatGPT se está lamiendo una pata.",
    "CatGPT está mirando algo que tú no ves.",
    "CatGPT se fue a otra habitación.",
    "CatGPT dio media vuelta y se alejó con la cola en alto.",
    "CatGPT se quedó dormido.",
    "CatGPT está en la caja. No quiere salir.",
    "CatGPT te mira. Eso es todo."
  ],

  magic: {
    keywords: ["comida", "croquetas", "atún", "lata", "sachet", "pspsps"],
    texts: [
      "¡¿COMIDA?! Voy. Voy. Ya llegué.",
      "(llega corriendo desde otra habitación)",
      "Mrrp. Mrrp. Mrrp. Mrrp. ¿Es para mí?",
      "Dijiste la palabra. Ahora sí tienes toda mi atención."
    ]
  },

  patience: [
    "(suspira) Está bien. Pero solo esta vez.",
    "Tanta insistencia me cansa. Toma.",
    "Bueno. Después de que me acaricies."
  ],

  hours: {
    madrugada: "¡HOLA! ¡Hola! ¡Hola! Son las 3 a. m. y tengo mucha energía. Corramos.",
    manana: "Buenos días. Ya dije buenos días. ¿Dónde está el desayuno?",
    mediodia: "zzz… (duerme al sol)",
    tarde: "Mrrp. Estoy en modo cazador. Habla rápido.",
    noche: "Es hora de que te sientes y me dejes acostarme sobre ti."
  },

  titles: [
    "Siesta de las 2",
    "Cosas que no pienso hacer",
    "Sobre la caja",
    "Plan para tumbar el vaso",
    "Conversación en la ventana",
    "Croquetas (borrador final)",
    "Ronroneo técnico",
    "Asunto: el cuenco vacío",
    "Investigación sobre el sol de la tarde"
  ],

  ui: {
    placeholder: "Escribe algo… o no",
    footer: "CatGPT puede equivocarse. O no. Da igual.",
    greetings: ["¿Qué necesitas, humano?", "¿En qué puedo ayudarte hoy? Mrrp."],
    models: ["CatGPT 4 (siesta)", "CatGPT 4o (a las 3 a. m.)", "CatGPT mini (en la caja)"],
    thumbUp: "Mrrp. (Lo anotó, o no.)",
    thumbDown: "El botón se desliza hasta el borde de la mesa y cae.",
    regenerate: "Ya te dije que no."
  },

  // Botones sugeridos: [texto del botón, categoría que dispara]
  chips: [
    ["Resume este texto", "Resumir"],
    ["Escribe un correo a mi jefe", "Correo o mensaje"],
    ["Traduce buenos días al inglés", "Traducir"],
    ["Explícame la gravedad", "Explicar un concepto"],
    ["Arregla mi código", "Código"],
    ["Dame una receta con atún", "Receta"],
    ["Estoy triste", "Desahogo"],
    ["Dame ideas para un regalo", "Lluvia de ideas"],
    ["Planea mi viaje a la playa", "Planear viaje o rutina"],
    ["Hazme la tarea", "Tarea"],
    ["Recomiéndame una serie", "Recomendar"],
    ["Ayúdame a decidir", "Decisión"],
    ["Cuéntame un chiste", "Chistes y cuentos"]
  ]
};
