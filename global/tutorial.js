import Shepherd from 'https://cdn.jsdelivr.net/npm/shepherd.js@13.0.0/dist/esm/shepherd.mjs';

document.addEventListener('DOMContentLoaded', function() {
  const tutorialBtn = document.getElementById('tutorial-btn');
  if (!tutorialBtn) return;
  tutorialBtn.addEventListener('click', function() {
    console.log("clicked")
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
    console.log("tour", tour)
    tour.addStep({
      title: 'Global View',
      text: 'This view allows you to see the data for all patients.',
      attachTo: { element: '#patient-dropdown', on: 'bottom' },
      buttons: [ { text: 'Next', action: tour.next } ]
    });
    tour.addStep({
      title: 'Risk & Health Dashboard',
      text: 'On the right, the dashboard summarizes clinical risk scores and comorbidities for all patients.',
      attachTo: { element: '#dashboard', on: 'left' },
      buttons: [ { text: 'Back', action: tour.back }, { text: 'Next', action: tour.next } ]
    });
    tour.addStep({
      title: 'Common Conditions',
      text: 'On the right, view the top 10 active conditions in common between all patients.',
      attachTo: { element: '#condition-chart-container', on: 'left' },
      buttons: [ { text: 'Back', action: tour.back }, { text: 'Next', action: tour.next } ]
    });
    tour.addStep({
      title: 'Latest Vitals',
      text: 'Below, view the latest vitals for all patients. Any values outside of the normal range are highlighted in red.',
      attachTo: { element: '#vitals-chart', on: 'top' },
      buttons: [ { text: 'Back', action: tour.back }, { text: 'Done', action: tour.complete } ]
    })
    tour.start();
  });
  
}); 