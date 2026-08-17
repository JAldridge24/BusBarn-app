import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const resources = {
  en: {
    translation: {
      // Status labels
      "status.todo": "To Do",
      "status.in_progress": "In Progress",
      "status.review": "Review",
      "status.done": "Done",
      "status.redo_required": "Redo Required",

      // Buttons
      "btn.complete": "Complete",
      "btn.complete_checklist": "Complete Checklist",
      "btn.submitting": "Submitting…",
      "btn.upload_image": "Upload Image",
      "btn.close": "Close",
      "btn.cancel": "Cancel",
      "btn.approve_done": "✓ Approve & Mark Done",
      "btn.request_redo": "Request Redo on Prep",
      "btn.submit_redo": "Submit Redo Request",
      "btn.saving": "Saving…",
      "btn.checklist": "Checklist",
      "btn.log_out": "Log Out",

      // Phases
      "phase.general": "General",
      "phase.exterior": "Exterior",
      "phase.electrical": "Electrical",
      "phase.carpentry": "Carpentry",
      "phase.plumbing": "Plumbing",
      "phase.finishing": "Finishing",
      "phase.inspection": "Inspection",

      // Labels
      "label.prerequisite": "Prerequisite",
      "label.description": "Description",
      "label.status": "Status",
      "label.priority": "Priority",
      "label.assigned_to": "Assigned To",
      "label.unassigned": "Unassigned",
      "label.start_date": "Start Date",
      "label.end_date": "End Date",
      "label.checklist": "Checklist",
      "label.photos": "Photos",
      "label.no_checklist": "No checklist items",
      "label.redo_describe": "Describe the issue with the prerequisite task:",
      "label.language": "Language",
      "label.completed": "Completed",
      "label.all_caught_up": "You're all caught up!",
      "label.no_active_tasks": "No active tasks assigned to you right now.",
      "label.urgent_redo": "!! URGENT REDO",
      "label.redo_required_badge": "REDO REQUIRED",
      "label.under": "Under",
      "label.bus": "Bus",
    },
  },
  es: {
    translation: {
      // Status labels
      "status.todo": "Por Hacer",
      "status.in_progress": "En Progreso",
      "status.review": "Revisión",
      "status.done": "Completado",
      "status.redo_required": "Requiere Revisión",

      // Buttons
      "btn.complete": "Completar",
      "btn.complete_checklist": "Completar Lista",
      "btn.submitting": "Enviando…",
      "btn.upload_image": "Subir Imagen",
      "btn.close": "Cerrar",
      "btn.cancel": "Cancelar",
      "btn.approve_done": "✓ Aprobar y Marcar Listo",
      "btn.request_redo": "Solicitar Rehacer Prep",
      "btn.submit_redo": "Enviar Solicitud",
      "btn.saving": "Guardando…",
      "btn.checklist": "Lista",
      "btn.log_out": "Cerrar Sesión",

      // Phases
      "phase.general": "General",
      "phase.exterior": "Exterior",
      "phase.electrical": "Eléctrico",
      "phase.carpentry": "Carpintería",
      "phase.plumbing": "Plomería",
      "phase.finishing": "Acabados",
      "phase.inspection": "Inspección",

      // Labels
      "label.prerequisite": "Requisito Previo",
      "label.description": "Descripción",
      "label.status": "Estado",
      "label.priority": "Prioridad",
      "label.assigned_to": "Asignado A",
      "label.unassigned": "Sin Asignar",
      "label.start_date": "Fecha de Inicio",
      "label.end_date": "Fecha de Fin",
      "label.checklist": "Lista de Verificación",
      "label.photos": "Fotos",
      "label.no_checklist": "Sin elementos en la lista",
      "label.redo_describe": "Describe el problema con la tarea previa:",
      "label.language": "Idioma",
      "label.completed": "Completados",
      "label.all_caught_up": "¡Estás al día!",
      "label.no_active_tasks": "No tienes tareas activas asignadas ahora mismo.",
      "label.urgent_redo": "!! REHACER URGENTE",
      "label.redo_required_badge": "REQUIERE REVISIÓN",
      "label.under": "En",
      "label.bus": "Bus",
    },
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export default i18n;