# FHIRLIGHT

## A NOVEL, INTUITIVE CLINICIAN CENTERED FHIR PATIENT DATA VISUALIZATION AND ANALYSIS TOOL USING

### Demo Video

[Watch on YouTube](https://youtu.be/bCR_XdVhDV8)

### Features:
1. **Tutorial Mode**: Features an inbuilt helper functionality that allows the user to understand how to use the application.
2. Patient View
    Gives the various health metrics of a particular patient
    1. **Vitals Chart**:  (__Line Chart__) The smooth line chart effectively
highlights vital sign trends over
time, with color transitions
enhancing critical change
visibility. It suits real-time
monitoring and supports fast,
confident clinical responses.
    2. **Lab Test Chart**:  (__Small Multiple Timeline chart__) By employing small multiples
(one spark line per metric), this
dashboard surfaces patient
temporal trends at a glance.
Interactive tooltips provide
additional depth, enabling easy
comparisons across RBC, WBC,
and Platelet panels.
    3. **Patient Pathway Chart** (__Sunburst chart__) Shows the patient's diagnostic pathways. (Symptoms -> Metric -> Diagnosis)
    4. **Individual Patient Risk Gauges** (__Small Multiple Gauge Chart__): The semi-circular gauges offer
instant risk categorization for
stroke, cardiac events, and
sepsis. By simplifying risk scores
into easy-to-read visuals, they
speed up triage and treatment
prioritization at the bedside.
    5. **Patient Timeline Chart** (__Custom Gannt Chart__) Offers an overall Gantt-style view
of patient encounters and vitals,
making it easy to trace timelines,
spot overlapping events, and
surface critical patterns for faster
clinical insights.
3. Global View: 
    1. **All Patients Risk Gauges**:  (__Line Chart__) The semi-circular gauges offer
instant risk categorization for
stroke, cardiac events, and
sepsis. By simplifying risk scores
into easy-to-read visuals, they
speed up triage and treatment
prioritization at the bedside.
    2. **Public Health - Conditions Dashboard**: (__Horizontal Bar Chart__) The horizontal bar chart
highlights the most
common active conditions,
allowing healthcare
professionals to quickly
identify public health
priorities. Hover interactions
provide deeper patient-level
insights when needed.
    3. **Vital Signs Panel View**: This compact, panel-based layout
presents critical vital signs for
multiple patients simultaneously.
It streamlines the monitoring
process and makes it easy to
spot abnormal readings across
large patient groups without
overwhelming the viewer.

### FHIRLight Patient Loader
As part of this project we also created an Open Source FHIR Patient Bundle Data Loader, which helped prepare and digest data required, and served as a backbone for FHIRLight.
[In House FHIRLight Library - FHIRLightPatientLoader](https://github.com/AbhishekSinghDhadwal/FHIRLightPatientLoader)

A demo of its capabilities can be viewed via the publically available function showcase - accessible via the link below. 
[FHIRLightPatientLoader function showcase](https://abhisheksinghdhadwal.github.io/FHIRLightPatientLoader/examples/function-showcase.html)

### Usage
1. Run `main.html` with Live Server.
2. Click `Show Tutorial` button on the top right of the page to see how to use the application.
3. `Patient View` and `Global View` are available on the left hand side navigation bar.
