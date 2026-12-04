// Éditeur du processus : bpmn-js + panneau de propriétés Camunda 7 (conditions, acteurs, formulaires,
// services). Construit par `npm run build` vers public/modeleur/.
import BpmnModeler from 'bpmn-js/lib/Modeler';
import {
  BpmnPropertiesPanelModule,
  BpmnPropertiesProviderModule,
  CamundaPlatformPropertiesProviderModule,
} from 'bpmn-js-properties-panel';
import CamundaBehaviorsModule from 'camunda-bpmn-js-behaviors/lib/camunda-platform';
import camunda from 'camunda-bpmn-moddle/resources/camunda.json';

import 'bpmn-js/dist/assets/diagram-js.css';
import 'bpmn-js/dist/assets/bpmn-js.css';
import 'bpmn-js/dist/assets/bpmn-font/css/bpmn.css';
import '@bpmn-io/properties-panel/dist/assets/properties-panel.css';

export function creerModeleur(conteneur, panneau) {
  return new BpmnModeler({
    container: conteneur,
    propertiesPanel: {
      parent: panneau,
      // ce que le moteur exécute est ouvert d'emblée : condition, acteur, formulaire, service
      layout: { groups: Object.fromEntries(['Condition', 'UserAssignment', 'FormData', 'Implementation']
        .map((g) => [`CamundaPlatform__${g}`, { open: true }])) },
    },
    additionalModules: [
      BpmnPropertiesPanelModule,
      BpmnPropertiesProviderModule,
      CamundaPlatformPropertiesProviderModule,
      CamundaBehaviorsModule,
    ],
    moddleExtensions: { camunda },
    textRenderer: {
      defaultStyle: { fontFamily: 'Plex, Arial, sans-serif', fontSize: 14, fontWeight: 500 },
      externalStyle: { fontSize: 13 },
    },
  });
}
