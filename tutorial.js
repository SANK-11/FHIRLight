import Shepherd from 'https://cdn.jsdelivr.net/npm/shepherd.js@13.0.0/dist/esm/shepherd.mjs';

document.addEventListener('DOMContentLoaded', function() {
  const tutorialBtn = document.getElementById('tutorial-btn');
  if (!tutorialBtn) return;
  tutorialBtn.addEventListener('click', function() {
    const tour = new Shepherd.Tour({
      useModalOverlay: true,
      defaultStepOptions: {
        scrollTo: { behavior: 'smooth', block: 'center' },
        cancelIcon: { enabled: true },
        classes: 'shepherd-theme-custom',
        modalOverlayOpeningPadding: 8,
        modalOverlayOpeningRadius: 8
      }
    });
    tour.addStep({
      title: 'Patient Selector',
      text: 'Use this dropdown to select a patient and view their data.',
      attachTo: { element: '#patient-dropdown', on: 'bottom' },
      buttons: [ { text: 'Next', action: tour.next } ]
    });
    tour.addStep({
      title: 'Vitals Dashboard',
      text: 'This section shows the patient vitals dashboard, including controls for attribute and time range.',
      attachTo: { element: '#vitals-dashboard', on: 'top' },
      buttons: [ { text: 'Back', action: tour.back }, { text: 'Next', action: tour.next } ]
    });
    tour.addStep({
      title: 'Vitals Gauge & Cards',
      text: 'On the left, see the average gauge rating of the vital sign selected and latest BMI, weight, and height.',
      attachTo: { element: '.vitals-left', on: 'right' },
      buttons: [ { text: 'Back', action: tour.back }, { text: 'Next', action: tour.next } ]
    });
    tour.addStep({
      title: 'Vitals Trend Chart',
      text: 'On the right, view the selected vital trend over time. Hover over each point to see the exact value.',
      attachTo: { element: '.vitals-right', on: 'left' },
      buttons: [ { text: 'Back', action: tour.back }, { text: 'Next', action: tour.next } ]
    });
    tour.addStep({
      title: 'Lab Metrics',
      text: 'This section visualizes lab results and reference ranges. Hover over each point to see the exact value.',
      attachTo: { element: '#lab-metrics-container', on: 'top' },
      buttons: [ { text: 'Back', action: tour.back }, { text: 'Next', action: tour.next } ]
    });
    tour.addStep({
      title: 'Pathways Overview',
      text: 'See diagnostic pathways and their visualizations here. Click on a pathway to understand the patient\'s journey.',
      attachTo: { element: '#pathways-container', on: 'top' },
      buttons: [ { text: 'Back', action: tour.back }, { text: 'Next', action: tour.next } ]
    });
    tour.addStep({
      title: 'Risk & Health Dashboard',
      text: 'This dashboard summarizes clinical risk scores and comorbidities. Hover over the cards to see more details.',
      attachTo: { element: '#risk-dashboard', on: 'top' },
      buttons: [ { text: 'Back', action: tour.back }, { text: 'Next', action: tour.next } ]
    });
    tour.addStep({
      title: 'Patient Encounter Timeline',
      text: 'Explore the patient encounter timeline and details here. Click on an encounter period to get all of the information associated with this clinical episode.',
      attachTo: { element: '#all-timeline-container', on: 'top' },
      buttons: [ { text: 'Back', action: tour.back }, { text: 'Done', action: tour.complete } ]
    });
    tour.start();
  });
}); 