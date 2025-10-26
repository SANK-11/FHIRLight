let selectedPatientInstance = null;
let tooltip = null;  

const vitalsMetrics = [
    { key: 'hr', label: 'Heart Rate (bpm)', loinc: '8867-4', range: [60,100], component: false },
    { key: 'sbp', label: 'Systolic BP (mmHg)', loinc: '8480-6', range: [90,120], component: true },
    { key: 'dbp', label: 'Diastolic BP (mmHg)', loinc: '8462-4', range: [60,80], component: true },
    { key: 'rr', label: 'Resp Rate (breaths/min)', loinc: '9279-1', range: [12,20], component: false },
    { key: 'temp', label: 'Temperature (°C)', loinc: '8310-5', range: [36.1,37.2], component: false }
];

const CHA2DS2VASc_CODES = {
    heartFailure: ['428.0', 'I50', 'SNOMED:84114007'],
    hypertension: ['401', 'I10', 'SNOMED:38341003'],
    diabetes: ['250', 'E10', 'E11', 'SNOMED:44054006'],
    stroke: ['434', 'I63', 'SNOMED:230690007', 'SNOMED:116288000'],
    tia: ['435', 'G45', 'SNOMED:266257000'],
    vascular: ['410', 'I21', 'SNOMED:22298006', 'SNOMED:53741008', 'SNOMED:195100011900003']
};

const HASBLED_CODES = {
    hypertension: ['401', 'I10', 'SNOMED:38341003'],
    renal: ['585', 'N18', 'SNOMED:90721000119101'],
    liver: ['571', 'K74', 'SNOMED:235856003'],
    stroke: ['434', 'I63', 'SNOMED:230690007'],
    bleed: ['459', 'R58', 'SNOMED:131148009'],
    alcohol: ['305.0', 'F10', 'SNOMED:15167005'],
    drug: ['304', 'F11', 'SNOMED:105590001']
};

const CCI_CODES = {
    'myocardial infarction': ['I21', '410', 'SNOMED:22298006'],
    'congestive heart failure': ['I50', '428', 'SNOMED:84114007'],
    'peripheral vascular disease': ['I73', '443', 'SNOMED:195100011900003'],
    'cerebrovascular disease': ['I63', '434', 'SNOMED:230690007'],
    'dementia': ['F03', '290', 'SNOMED:52448006'],
    'chronic pulmonary': ['J44', '496', 'SNOMED:13645005'],
    'connective tissue': ['M32', '710', 'SNOMED:105969002'],
    'ulcer': ['K25', '531', 'SNOMED:13200003'],
    'mild liver': ['K73', '571', 'SNOMED:235856003'],
    'diabetes with': ['E10.7', 'E11.7', 'SNOMED:46635009'],
    'hemiplegia': ['G81', '342', 'SNOMED:127013003'],
    'moderate renal': ['N18.4', '585.4', 'SNOMED:433144002'],
    'tumor': ['C80', '199', 'SNOMED:363346000'],
    'leukemia': ['C91', 'SNOMED:91857003'],
    'lymphoma': ['C85', 'SNOMED:118600007'],
    'moderate liver': ['K74', 'SNOMED:235856003'],
    'metastatic': ['C77', 'SNOMED:94340000']
};

const ANTIHYPERTENSIVE_CODES = ['C09', 'C07', 'C08', 'C03', 'C02', 'SNOMED:372756000'];
const CONFUSION_CODES = ['R41', 'SNOMED:30088000', 'SNOMED:110483000'];

const framinghamColorScale = d3.scaleLinear()
    .domain([0, 10, 20, 30])
    .range(['#31a354', '#fdae6b', '#fc4e2a', '#32127A']);

document.addEventListener('DOMContentLoaded', function() {
    initGauges();
});

function initGauges() {
    const riskDashboard = document.getElementById('risk-dashboard');
    if (riskDashboard) {
        riskDashboard.style.display = 'none';
    }
    
    const dropdown = document.getElementById('patient-dropdown');
    if (dropdown) {
        dropdown.addEventListener('change', function(event) {
            const filepath = event.target.value;
            if (filepath) {
                loadPatientForRisk(filepath);
            }
        });
    }
    const defaultValue = dropdown.value;
    if (defaultValue) {
        loadPatientForRisk(defaultValue);
    }
}

async function loadPatientForRisk(filepath) {
    try {
        console.log("filepath",filepath)
        selectedPatientInstance = await FHIRLightPatientLoader.loadPatient(filepath);
        
        if (selectedPatientInstance) {
            const riskDashboard = document.getElementById('risk-dashboard');
            if (riskDashboard) {
                riskDashboard.style.display = 'block';
            }
            
            renderRiskDashboard();
        }
    } catch (error) {
        console.error("Error loading patient for risk assessment:", error);
        const dashboard = document.getElementById('dashboard');
        if (dashboard) {
            dashboard.innerHTML = '<div class="error-message">Error loading patient risk data</div>';
        }
    }
}

function matchByCodeOrText(condition, codeList, textList=[]) {
    if (condition.code?.coding) {
        for (const coding of condition.code.coding) {
            if (codeList.some(code => coding.code?.startsWith(code.replace('SNOMED:','')))) {
                return true;
            }
        }
    }
    
    const txt = condition.code?.text?.toLowerCase() || '';
    return textList.some(t => txt.includes(t));
}

function computeCHA2DS2VASc(p) {
    let breakdown = [];
    let s = 0;
    const age = p.getAge();
    const conds = p.getActiveConditions();
    
    function add(desc, match, pts) { 
        if (match) {
            s += pts;
            breakdown.push(`${desc}: +${pts}`);
        }
    }
    
    add('Heart Failure', conds.some(c => matchByCodeOrText(c, CHA2DS2VASc_CODES.heartFailure, ['heart failure'])), 1);
    add('Hypertension', conds.some(c => matchByCodeOrText(c, CHA2DS2VASc_CODES.hypertension, ['hypertension'])), 1);
    
    if (age >= 75) add('Age ≥75', true, 2);
    else if (age >= 65) add('Age 65–74', true, 1);

    add('Diabetes', conds.some(c => matchByCodeOrText(c, CHA2DS2VASc_CODES.diabetes, ['diabetes'])), 1);
    add('Stroke/TIA', conds.some(c => matchByCodeOrText(c, CHA2DS2VASc_CODES.stroke, ['stroke']) || matchByCodeOrText(c, CHA2DS2VASc_CODES.tia, ['tia'])), 2);
    add('Vascular Disease', conds.some(c => matchByCodeOrText(c, CHA2DS2VASc_CODES.vascular, ['infarct','pad','atheroscl'])), 1);
    add('Female', p.gender === 'female', 1);

    return { score: s, breakdown };
}

function computeHASBLED(p) {
    let breakdown = [];
    let s = 0;
    const age = p.getAge();
    const conds = p.getActiveConditions();
    function add(desc, match, pts) { if (match) { s += pts; breakdown.push(`${desc}: +${pts}`); } }
    add('Hypertension', conds.some(c => matchByCodeOrText(c, HASBLED_CODES.hypertension, ['hypertension'])), 1);
    add('Renal/Liver Disease', conds.some(c => matchByCodeOrText(c, HASBLED_CODES.renal, ['renal']) || matchByCodeOrText(c, HASBLED_CODES.liver, ['liver'])), 1);
    add('Stroke History', conds.some(c => matchByCodeOrText(c, HASBLED_CODES.stroke, ['stroke'])), 1);
    add('Bleeding History', conds.some(c => matchByCodeOrText(c, HASBLED_CODES.bleed, ['bleed','hemorrhage'])), 1);
    if (age > 65) add('Age >65', true, 1);
    add('Drug/Alcohol Use', conds.some(c => matchByCodeOrText(c, HASBLED_CODES.alcohol, ['alcohol']) || matchByCodeOrText(c, HASBLED_CODES.drug, ['drug'])), 1);
    return { score: s, breakdown };
}

function computeCharlson(p) {
    const conds = p.getActiveConditions();
    let score = 0;
    let breakdown = [];
    for (const [desc, codes] of Object.entries(CCI_CODES)) {
        const match = conds.some(c => matchByCodeOrText(c, codes, [desc]));
        if (match) {
            let pts = 1;
            if (desc === 'diabetes with' || desc === 'hemiplegia' || desc === 'moderate renal' || desc === 'tumor' || desc === 'leukemia' || desc === 'lymphoma') pts = 2;
            if (desc === 'moderate liver') pts = 3;
            if (desc === 'metastatic') pts = 6;
            score += pts;
            breakdown.push(`${desc}: +${pts}`);
        }
    }
    return { score, breakdown };
}

function computeFramingham(p) {
    const age = p.getAge();
    const male = p.gender === 'male';

    const labs = p.getObservationsByCategory('laboratory');
    const totChol = labs.find(o => o.code?.coding?.some(c => c.code === '2093-3'))?.valueQuantity?.value;
    const hdl = labs.find(o => o.code?.coding?.some(c => c.code === '2085-9'))?.valueQuantity?.value;

    const bpObs = p.getObservationsByCategory('vital-signs').filter(o => Array.isArray(o.component));
    let sbp = null, onTreatment = false;
    bpObs.forEach(o => {
        const comp = o.component.find(c => c.code?.coding?.some(cd => cd.code === '8480-6'));
        if (comp) {
            const val = comp.valueQuantity.value;
            sbp = sbp === null ? val : Math.max(sbp, val);
        }
    });

    onTreatment = p.getActiveConditions().some(c => matchByCodeOrText(c, CHA2DS2VASc_CODES.hypertension, ['hypertension']));
    if (!onTreatment) {
        const meds = p.getActiveMedications();
        onTreatment = meds.some(med => med.medicationCodeableConcept?.coding?.some(coding => ANTIHYPERTENSIVE_CODES.some(code => coding.code?.startsWith(code))));
    }

    const smoker = p.getActiveConditions().some(c => matchByCodeOrText(c, [], ['smoking']));
    const diabetes = p.getActiveConditions().some(c => matchByCodeOrText(c, CHA2DS2VASc_CODES.diabetes, ['diabetes']));

    let pts = 0;
    let breakdown = [];
    const missing = [];
    const tables = {
        male: {
            age: [
                {range:[20,34],pts:-9},{range:[35,39],pts:-4},{range:[40,44],pts:0},
                {range:[45,49],pts:3},{range:[50,54],pts:6},{range:[55,59],pts:8},
                {range:[60,64],pts:10},{range:[65,69],pts:11},{range:[70,74],pts:12},
                {range:[75,79],pts:13}
            ],
            totChol: [
                {ageBracket:[20,39],breaks:[{max:159,pts:4},{max:199,pts:3},{max:239,pts:2},{max:279,pts:1},{max:1000,pts:0}]},
                {ageBracket:[40,49],breaks:[{max:159,pts:3},{max:199,pts:2},{max:239,pts:1},{max:279,pts:0},{max:1000,pts:-1}]},
                {ageBracket:[50,59],breaks:[{max:159,pts:2},{max:199,pts:1},{max:239,pts:0},{max:279,pts:-1},{max:1000,pts:-2}]},
                {ageBracket:[60,69],breaks:[{max:159,pts:1},{max:199,pts:0},{max:239,pts:-1},{max:279,pts:-2},{max:1000,pts:-3}]},
                {ageBracket:[70,79],breaks:[{max:159,pts:0},{max:199,pts:-1},{max:239,pts:-2},{max:279,pts:-3},{max:1000,pts:-4}]}
            ],
            hdl: [{max:35,pts:2},{max:45,pts:1},{max:50,pts:0},{max:60,pts:-1},{max:1000,pts:-2}],
            sbp: [
                {treated: true,  breaks:[{max:120,pts:0},{max:130,pts:3},{max:140,pts:4},{max:160,pts:5},{max:1000,pts:6}]},
                {treated: false, breaks:[{max:120,pts:0},{max:130,pts:1},{max:140,pts:2},{max:160,pts:3},{max:1000,pts:4}]}
            ],
            smoker: { pts: smoker ? 2 : 0 },
            diabetes: { pts: diabetes ? 2 : 0 }
        },
        female: {
            age: [
                {range:[20,34],pts:-7},{range:[35,39],pts:-3},{range:[40,44],pts:0},
                {range:[45,49],pts:3},{range:[50,54],pts:6},{range:[55,59],pts:8},
                {range:[60,64],pts:10},{range:[65,69],pts:12},{range:[70,74],pts:14},
                {range:[75,79],pts:16}
            ],
            totChol: [
                {ageBracket:[20,39],breaks:[{max:159,pts:4},{max:199,pts:3},{max:239,pts:2},{max:279,pts:1},{max:1000,pts:1}]},
                {ageBracket:[40,49],breaks:[{max:159,pts:3},{max:199,pts:2},{max:239,pts:1},{max:279,pts:0},{max:1000,pts:0}]},
                {ageBracket:[50,59],breaks:[{max:159,pts:2},{max:199,pts:1},{max:239,pts:0},{max:279,pts:-1},{max:1000,pts:-1}]},
                {ageBracket:[60,69],breaks:[{max:159,pts:1},{max:199,pts:0},{max:239,pts:-1},{max:279,pts:-2},{max:1000,pts:-2}]},
                {ageBracket:[70,79],breaks:[{max:159,pts:1},{max:199,pts:0},{max:239,pts:-1},{max:279,pts:-2},{max:1000,pts:-3}]}
            ],
            hdl: [{max:35,pts:2},{max:45,pts:1},{max:50,pts:0},{max:60,pts:-1},{max:1000,pts:-2}],
            sbp: [
                {treated: true,  breaks:[{max:120,pts:0},{max:130,pts:3},{max:140,pts:4},{max:160,pts:5},{max:1000,pts:6}]},
                {treated: false, breaks:[{max:120,pts:0},{max:130,pts:1},{max:140,pts:2},{max:160,pts:3},{max:1000,pts:4}]}
            ],
            smoker: { pts: smoker ? 2 : 0 },
            diabetes: { pts: diabetes ? 4 : 0 }
        }
    };
    
    const tbl = male ? tables.male : tables.female;

    const ageRow = (typeof age === 'number' && age >= 20 && age <= 79) ? tbl.age.find(e => age >= e.range[0] && age <= e.range[1]) : null;
    if (ageRow) { pts += ageRow.pts; breakdown.push(`Age: +${ageRow.pts}`); } else { missing.push('age'); }

    const tcTable = (typeof totChol === 'number' && typeof age === 'number') ? tbl.totChol.find(e => age >= e.ageBracket[0] && age <= e.ageBracket[1]) : null;
    const tcBreak = tcTable ? tcTable.breaks.find(b => totChol <= b.max) : null;
    if (tcBreak) { pts += tcBreak.pts; breakdown.push(`Total Cholesterol: +${tcBreak.pts}`); } else { missing.push('total cholesterol'); }

    const hdlBreak = (typeof hdl === 'number') ? tbl.hdl.find(b => hdl <= b.max) : null;
    if (hdlBreak) { pts += hdlBreak.pts; breakdown.push(`HDL: +${hdlBreak.pts}`); } else { missing.push('HDL'); }

    const sbpTable = (typeof sbp === 'number') ? tbl.sbp.find(e => e.treated === onTreatment) : null;
    const sbpBreak = sbpTable ? sbpTable.breaks.find(b => sbp <= b.max) : null;
    if (sbpBreak) { pts += sbpBreak.pts; breakdown.push(`SBP: +${sbpBreak.pts}`); } else { missing.push('SBP'); }

    if (typeof smoker === 'boolean') { pts += tbl.smoker.pts; breakdown.push(`Smoker: +${tbl.smoker.pts}`); } else { missing.push('smoker'); }
    if (typeof diabetes === 'boolean') { pts += tbl.diabetes.pts; breakdown.push(`Diabetes: +${tbl.diabetes.pts}`); } else { missing.push('diabetes'); }

    const riskTables = {
        male: {
            '-3':1, '-2':1, '-1':1, '0':1, '1':1, '2':1, '3':1, '4':1,
            '5':2, '6':2, '7':3, '8':4, '9':5, '10':7, '11':9, '12':12,
            '13':15,'14':20,'15':25,'16':30,'17':30,'18':30,'19':30,'20':30
        },
        female: {
            '-2':1, '-1':1, '0':1, '1':1, '2':1, '3':1, '4':1, '5':2,
            '6':2, '7':3, '8':4, '9':5, '10':7, '11':8, '12':10, '13':12,
            '14':15,'15':20,'16':25,'17':30,'18':30,'19':30,'20':30,'21':30
        }
    };
    
    const key = Math.max(
        Math.min(Math.max(...Object.keys(riskTables[male?'male':'female']).map(Number)), pts),
        Math.min(...Object.keys(riskTables[male?'male':'female']).map(Number))
    ).toString();
    
    let risk = riskTables[male?'male':'female'][key];
    
    if (missing.length > 0) {
        breakdown.push(`<span style='color:orange'>Partial score: missing ${missing.join(', ')}. Result may be underestimated.</span>`);
    }
    
    return { score: risk, max: 30, points: pts, breakdown };
}

function compute_qSOFA(p) {
    let score = 0;
    let breakdown = [];

    const rrObs = p.getObservationsByCategory('vital-signs').filter(o => o.code?.coding?.some(c => c.code === '9279-1'));
    const rr = rrObs.length ? rrObs.reduce((m, o) => Math.max(m, o.valueQuantity?.value || 0), 0) : 0;
    
    if (rr >= 22) {
        score++;
        breakdown.push('RR ≥22: +1');
    }

    const bpObs = p.getObservationsByCategory('vital-signs').filter(o => Array.isArray(o.component));
    let sbp = null;
    
    bpObs.forEach(o => {
        const comp = o.component.find(c => c.code?.coding?.some(cd => cd.code === '8480-6'));
        if (comp) {
            const val = comp.valueQuantity?.value || 0;
            sbp = sbp === null ? val : Math.min(sbp, val); 
        }
    });
    
    if (sbp !== null && sbp <= 100) {
        score++;
        breakdown.push('SBP ≤100: +1');
    }

    const mentation = p.getActiveConditions().some(c => matchByCodeOrText(c, CONFUSION_CODES, ['confus', 'deliri']));
    if (mentation) {
        score++;
        breakdown.push('Altered mentation: +1');
    }
    return { score, breakdown };
}

function getLatestVital(p, m) {
    const obsCat = p.getObservationsByCategory('vital-signs');
    let list;
    
    if (m.component) {
        list = obsCat.filter(o => Array.isArray(o.component) && o.component.some(c => c.code?.coding?.some(cd => cd.code === m.loinc)));
        
        if (!list.length) return null;
        
        const latest = list.reduce((a, b) => new Date(b.effectiveDateTime) > new Date(a.effectiveDateTime) ? b : a);
        const comp = latest.component.find(c => c.code?.coding?.some(cd => cd.code === m.loinc));
        
        return comp?.valueQuantity?.value || null;
    } else {
        list = obsCat.filter(o => o.code?.coding?.some(cd => cd.code === m.loinc));
        
        if (!list.length) return null;
        
        const latest = list.reduce((a, b) => new Date(b.effectiveDateTime) > new Date(a.effectiveDateTime) ? b : a);
        
        return latest.valueQuantity?.value || null;
    }
}

function renderRiskDashboard() {
    if (!selectedPatientInstance) return;
    
    if (!tooltip) {
        tooltip = d3.select('body')
            .append('div')
            .attr('id', 'gauge-tooltip')
            .style('position', 'absolute')
            .style('pointer-events', 'none')
            .style('background', 'rgb(44, 44, 44)')
            .style('color', 'rgb(255, 255, 255)')
            .style('padding', '6px 10px')
            .style('border-radius', '4px')
            .style('font-size', '13px')
            .style('display', 'none');
    }
    
    const cont = d3.select('#dashboard');
    cont.html(''); 
    
    const maxCha = 9, maxHasb = 6;
    const arc = d3.arc().innerRadius(30).outerRadius(45).startAngle(-Math.PI/2);
    
    const gaugeLabels = [
        { label: 'Stroke Risk (CHA2DS2VASc)', key: 'cha', max: maxCha },
        { label: 'Bleed Risk (HAS-BLED)', key: 'hasb', max: maxHasb },
        { label: 'Comorbidity (CCI)', key: 'cci', max: 37 },
        { label: '10-Year CHD Risk (Framingham)', key: 'framingham', max: 30 },
        { label: 'Sepsis Risk (qSOFA)', key: 'qsofa', max: 3 }
    ];

    
    const cards = cont.selectAll('.patient')
        .data([{p: selectedPatientInstance, name: "ad"}])
        .join('div')
        .attr('class', 'patient');
    

    const groups = cards.append('div')
        .attr('class', 'gauges');

    groups.selectAll('svg')
        .data(d => [
            { label: gaugeLabels[0].label, ...computeCHA2DS2VASc(d.p), max: maxCha, description: 'Estimates stroke risk in atrial fibrillation patients. Higher is worse.' },
            { label: gaugeLabels[1].label, ...computeHASBLED(d.p), max: maxHasb, description: 'Estimates bleeding risk for anticoagulated patients. Higher is worse.' },
            { label: gaugeLabels[2].label, score: computeCharlson(d.p).score, max: 37, breakdown: computeCharlson(d.p).breakdown, description: 'Charlson Comorbidity Index: predicts 10-year survival in patients with multiple comorbidities.' },
            { label: gaugeLabels[3].label, ...computeFramingham(d.p), description: 'Framingham 10-Year CHD Risk: percent risk of coronary heart disease in 10 years.' },
            { label: gaugeLabels[4].label, score: compute_qSOFA(d.p).score, max: 3, breakdown: compute_qSOFA(d.p).breakdown, description: 'qSOFA: quick sepsis-related organ failure assessment. 2+ suggests high risk of poor outcome.' }
        ])
        .join('svg')
        .attr('width', 140)
        .attr('height', 160)
        .attr('class', 'gauge-svg')
        .each(function(cfg, i) {
            let labelLines = cfg.label.length > 22 && cfg.label.includes('(')
                ? [cfg.label.split('(')[0].trim(), '(' + cfg.label.split('(')[1]]
                : [cfg.label];
            
            labelLines.forEach((line, j) => {
                d3.select(this)
                    .append('text')
                    .attr('class', 'axis-label')
                    .attr('x', 70)
                    .attr('y', 20 + j*13)
                    .attr('text-anchor', 'middle')
                    .style('font-size', '11px')
                    .style('font-weight', 'normal')
                    .text(line);
            });
            
            const gradId = `gauge-gradient-${i}-${Math.random().toString(36).substr(2, 5)}`;
            const defs = d3.select(this).append('defs');
            const grad = defs.append('linearGradient')
                .attr('id', gradId)
                .attr('x1', '0%')
                .attr('y1', '0%')
                .attr('x2', '100%')
                .attr('y2', '0%');
            
            grad.append('stop')
                .attr('offset', '0%')
                .attr('stop-color', '#B3446C');
            grad.append('stop')
                .attr('offset', '100%')
                .attr('stop-color', '#32127A');
            
            const arcColor = cfg.label.includes('Framingham')
                ? framinghamColorScale(cfg.score)
                : `url(#${gradId})`;
            
            const svg = d3.select(this)
                .append('g')
                .attr('transform', 'translate(70,85)');
            
            svg.append('path')
                .datum(cfg.max)
                .attr('d', () => arc.endAngle(Math.PI/2)())
                .attr('fill', '#eee');
            
            svg.append('path')
                .datum(cfg.score)
                .attr('d', () => arc.endAngle(-Math.PI/2 + (cfg.score/cfg.max)*Math.PI)())
                .attr('fill', arcColor);
            
            svg.append('text')
                .attr('class', 'gauge-label')
                .attr('y', 5)
                .attr('text-anchor', 'middle')
                .text(cfg.label.includes('Framingham') ? `${cfg.score}%` : cfg.score);
            
            d3.select(this)
                .append('text')
                .attr('class', 'axis-label')
                .attr('x', 70)
                .attr('y', 150)
                .attr('text-anchor', 'middle')
                .style('font-size', '12px')
                .text(`Range: 0–${cfg.max}`);
                
            d3.select(this).on('mouseover', function(event) {
                let tooltipContent = `<strong>${cfg.label}</strong><br>${cfg.description}<br><br>`;
                if (cfg.breakdown && cfg.breakdown.length) {
                    tooltipContent += "<strong>Breakdown:</strong><br>" + cfg.breakdown.join('<br>');
                }
                
                tooltip.html(tooltipContent)
                    .style('display', 'block')
                    .style('top', `${event.pageY + 10}px`)
                    .style('left', `${event.pageX + 10}px`);
            }).on('mousemove', function(event) {
                tooltip
                    .style('top', `${event.pageY + 10}px`)
                    .style('left', `${event.pageX + 10}px`);
            }).on('mouseout', function() {
                tooltip.style('display', 'none');
            });
        });
}



