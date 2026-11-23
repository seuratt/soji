import type { AppLocale } from "./copy";

/** "My work" copy (spec 2026-11-12 §5). Parity tested in copy.test.ts. */
type C = {
  title: string;
  intro: string;
  tabs: { applications: string; work: string };
  add: string;
  empty: { title: string; body: string };
  sections: { active: string; paused: string; ended: string };
  status: { ACTIVE: string; PAUSED: string; ENDED: string };
  pay: { HOURLY: string; TASK: string; FIXED: string; MONTH: string; PROJECT: string; perHour: string; perTask: string; perMonth: string; perProject: string; none: string };
  since: string;
  ended: string;
  thisMonth: string;
  total: string;
  hours: string;
  incomes: string;
  addIncome: string;
  fromApplication: string;
  actions: { edit: string; pause: string; resume: string; end: string; remove: string; removeConfirm: string; endConfirm: string };
  form: { titleNew: string; titleEdit: string; name: string; company: string; payType: string; rate: string; currency: string; period: string; start: string; end: string; notes: string; save: string; cancel: string; nameRequired: string };
  saved: string;
  errors: Record<"signed_out" | "forbidden" | "not_found" | "invalid", string>;
  locked: { title: string; body: string };
  readOnly: string;
  home: { title: string; none: string; all: string };
  finance: { byWork: string; other: string; linkAsk: string; link: string; linked: string; pickWork: string; tasks: string; computed: string };
};

export const WORK_COPY: Record<AppLocale, C> = {
  en: {
    title: "My work",
    intro: "The jobs you got: what each pays, since when, and what you have earned from it.",
    tabs: { applications: "Applications", work: "My work" },
    add: "New work",
    empty: { title: "No work yet.", body: "When an application moves to “Working”, it appears here. You can also add work from outside SOJI." },
    sections: { active: "Active", paused: "Paused", ended: "Finished" },
    status: { ACTIVE: "Active", PAUSED: "Paused", ENDED: "Finished" },
    pay: { HOURLY: "Per hour", TASK: "Per task", FIXED: "Fixed amount", MONTH: "per month", PROJECT: "per project", perHour: "{rate}/h", perTask: "{rate}/task", perMonth: "{rate}/month", perProject: "{rate}/project", none: "Rate not set" },
    since: "Since {date}",
    ended: "{from} – {to}",
    thisMonth: "This month",
    total: "Total earned",
    hours: "{n} h",
    incomes: "Payments: {n}",
    addIncome: "Add income",
    fromApplication: "From an application",
    actions: { edit: "Edit", pause: "Pause", resume: "Resume", end: "Finish", remove: "Delete", removeConfirm: "Delete this work? The incomes stay in Finance, without the link.", endConfirm: "Mark this work as finished? It stays in your history." },
    form: { titleNew: "New work", titleEdit: "Edit work", name: "Project or role", company: "Platform or client", payType: "How it pays", rate: "Rate", currency: "Currency", period: "Fixed amount is", start: "Start date", end: "End date", notes: "Notes", save: "Save", cancel: "Cancel", nameRequired: "Write the project or role." },
    saved: "Saved",
    errors: { signed_out: "Sign in again.", forbidden: "This needs SOJI Pro.", not_found: "That work no longer exists.", invalid: "Check the fields and try again." },
    locked: { title: "Keep track of the work you got", body: "Each project with its rate, start date, hours and what you earned from it, linked to your finance records." },
    readOnly: "Read-only: renew to edit your work.",
    home: { title: "Active work", none: "No active work.", all: "See all" },
    finance: { byWork: "By project", other: "Without a project", linkAsk: "Link to “{work}”?", link: "Link", linked: "Linked", pickWork: "Project", tasks: "Tasks", computed: "Worked out from the rate. You can change it." },
  },
  pt: {
    title: "Trabalhos",
    intro: "Os trabalhos que conseguiste: quanto paga cada um, desde quando e quanto já ganhaste com ele.",
    tabs: { applications: "Candidaturas", work: "Trabalhos" },
    add: "Novo trabalho",
    empty: { title: "Ainda não tens trabalhos.", body: "Quando uma candidatura passa a “A trabalhar”, aparece aqui. Também podes acrescentar trabalhos de fora da SOJI." },
    sections: { active: "Ativos", paused: "Em pausa", ended: "Terminados" },
    status: { ACTIVE: "Ativo", PAUSED: "Em pausa", ENDED: "Terminado" },
    pay: { HOURLY: "À hora", TASK: "Por tarefa", FIXED: "Valor fixo", MONTH: "por mês", PROJECT: "por projeto", perHour: "{rate}/h", perTask: "{rate}/tarefa", perMonth: "{rate}/mês", perProject: "{rate}/projeto", none: "Sem taxa definida" },
    since: "Desde {date}",
    ended: "{from} – {to}",
    thisMonth: "Este mês",
    total: "Total ganho",
    hours: "{n} h",
    incomes: "Pagamentos: {n}",
    addIncome: "Registar ganho",
    fromApplication: "Veio de uma candidatura",
    actions: { edit: "Editar", pause: "Pausar", resume: "Retomar", end: "Terminar", remove: "Apagar", removeConfirm: "Apagar este trabalho? Os ganhos ficam nas Finanças, sem a ligação.", endConfirm: "Marcar este trabalho como terminado? Fica no teu histórico." },
    form: { titleNew: "Novo trabalho", titleEdit: "Editar trabalho", name: "Projeto ou função", company: "Plataforma ou cliente", payType: "Como paga", rate: "Taxa", currency: "Moeda", period: "O valor fixo é", start: "Data de início", end: "Data de fim", notes: "Notas", save: "Guardar", cancel: "Cancelar", nameRequired: "Escreve o projeto ou a função." },
    saved: "Guardado",
    errors: { signed_out: "Entra outra vez.", forbidden: "Isto precisa do SOJI Pro.", not_found: "Esse trabalho já não existe.", invalid: "Verifica os campos e tenta outra vez." },
    locked: { title: "Acompanha os trabalhos que conseguiste", body: "Cada projeto com a taxa, a data de início, as horas e quanto ganhaste, ligado aos teus registos de finanças." },
    readOnly: "Só leitura: renova para editar os teus trabalhos.",
    home: { title: "Trabalhos ativos", none: "Sem trabalhos ativos.", all: "Ver todos" },
    finance: { byWork: "Por projeto", other: "Sem projeto", linkAsk: "Ligar a “{work}”?", link: "Ligar", linked: "Ligado", pickWork: "Projeto", tasks: "Tarefas", computed: "Calculado a partir da taxa. Podes mudar." },
  },
  es: {
    title: "Trabajos",
    intro: "Los trabajos que conseguiste: cuánto paga cada uno, desde cuándo y cuánto has ganado con él.",
    tabs: { applications: "Candidaturas", work: "Trabajos" },
    add: "Nuevo trabajo",
    empty: { title: "Aún no tienes trabajos.", body: "Cuando una candidatura pasa a “Trabajando”, aparece aquí. También puedes añadir trabajos de fuera de SOJI." },
    sections: { active: "Activos", paused: "En pausa", ended: "Terminados" },
    status: { ACTIVE: "Activo", PAUSED: "En pausa", ENDED: "Terminado" },
    pay: { HOURLY: "Por hora", TASK: "Por tarea", FIXED: "Importe fijo", MONTH: "al mes", PROJECT: "por proyecto", perHour: "{rate}/h", perTask: "{rate}/tarea", perMonth: "{rate}/mes", perProject: "{rate}/proyecto", none: "Sin tarifa" },
    since: "Desde el {date}",
    ended: "{from} – {to}",
    thisMonth: "Este mes",
    total: "Total ganado",
    hours: "{n} h",
    incomes: "Pagos: {n}",
    addIncome: "Registrar ingreso",
    fromApplication: "Viene de una candidatura",
    actions: { edit: "Editar", pause: "Pausar", resume: "Reanudar", end: "Terminar", remove: "Eliminar", removeConfirm: "¿Eliminar este trabajo? Los ingresos se quedan en Finanzas, sin el enlace.", endConfirm: "¿Marcar este trabajo como terminado? Se queda en tu historial." },
    form: { titleNew: "Nuevo trabajo", titleEdit: "Editar trabajo", name: "Proyecto o puesto", company: "Plataforma o cliente", payType: "Cómo paga", rate: "Tarifa", currency: "Moneda", period: "El importe fijo es", start: "Fecha de inicio", end: "Fecha de fin", notes: "Notas", save: "Guardar", cancel: "Cancelar", nameRequired: "Escribe el proyecto o el puesto." },
    saved: "Guardado",
    errors: { signed_out: "Vuelve a entrar.", forbidden: "Esto necesita SOJI Pro.", not_found: "Ese trabajo ya no existe.", invalid: "Revisa los campos e inténtalo de nuevo." },
    locked: { title: "Sigue los trabajos que conseguiste", body: "Cada proyecto con su tarifa, fecha de inicio, horas y lo que ganaste, enlazado con tus registros de finanzas." },
    readOnly: "Solo lectura: renueva para editar tus trabajos.",
    home: { title: "Trabajos activos", none: "Sin trabajos activos.", all: "Ver todos" },
    finance: { byWork: "Por proyecto", other: "Sin proyecto", linkAsk: "¿Enlazar con “{work}”?", link: "Enlazar", linked: "Enlazado", pickWork: "Proyecto", tasks: "Tareas", computed: "Calculado a partir de la tarifa. Puedes cambiarlo." },
  },
};
