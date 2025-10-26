const _patient_bundle_location = '../patients';
const tooltip = d3.select('#tooltip');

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

const framinghamColorScale = d3.scaleLinear().domain([0, 10, 20, 30]).range(['#31a354', '#fdae6b', '#fc4e2a', '#32127A']); 

document.addEventListener('DOMContentLoaded', async () => 
{
    try 
    {
       
        // Loads the actual patient data
        const result = await FHIRLightPatientLoader.loadPatients(_patient_bundle_location, { batchSize: 50, continueOnError: false });
        const pats = result.patients.map(p => 
        ({
            p,
            name: p.name?.text || [p.name?.given?.join(' '), p.name?.family].filter(Boolean).join(' ')
        }));
        renderDashboard(pats);
        renderConditionChart(pats);
        renderVitalsChart(pats);
         // Loads UI elements not the actual patient data
         loadAllPatients();
         initializePatientDropdown();
         
         const globalBtn = document.getElementById('global-view-btn');
         if (globalBtn) {
             globalBtn.onclick = function() {
                 window.location.href = './global.html';
             };
         }
         const patientBtn = document.getElementById('patient-view-btn');
         if (patientBtn) {
             patientBtn.onclick = function() {
                 window.location.href = '../main.html';
             };
         }
    } 
    catch(e) 
    { 
        console.error(e); 
    }
});

function matchByCodeOrText(condition, codeList, textList=[]) 
{
    if (condition.code?.coding) 
    {
        for (const coding of condition.code.coding) 
        {
            if (codeList.some(code => coding.code?.startsWith(code.replace('SNOMED:','')))) 
            {
                return true;
            }
        }
    }
    
    const txt = condition.code?.text?.toLowerCase() || '';
    return textList.some(t => txt.includes(t));
}

function computeCHA2DS2VASc(p) 
{
    let breakdown = [];
    let s = 0;
    const age = p.getAge();
    const conds = p.getActiveConditions();
    
    function add(desc, match, pts) 
    { 
        if (match) 
        {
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

function computeHASBLED(p) 
{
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

function computeCharlson(p) 
{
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

function computeFramingham(p) 
{

    const age = p.getAge();
    const male = p.gender === 'male';

    const labs = p.getObservationsByCategory('laboratory');
    const totChol = labs.find(o => o.code?.coding?.some(c => c.code === '2093-3'))?.valueQuantity.value;
    const hdl = labs.find(o => o.code?.coding?.some(c => c.code === '2085-9'))?.valueQuantity.value;

    const bpObs = p.getObservationsByCategory('vital-signs').filter(o => Array.isArray(o.component));
    let sbp = null, onTreatment = false;
    bpObs.forEach(o => {
        const comp = o.component.find(c => c.code?.coding?.some(cd => cd.code === '8480-6'));
        if (comp) 
        {
            const val = comp.valueQuantity.value;
            sbp = sbp === null ? val : Math.max(sbp, val);
        }
    });

    onTreatment = p.getActiveConditions().some(c => matchByCodeOrText(c, CHA2DS2VASc_CODES.hypertension, ['hypertension']));
    if (!onTreatment) 
    {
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
        age:   [ {range:[20,34],pts:-9},{range:[35,39],pts:-4},{range:[40,44],pts:0},
                {range:[45,49],pts:3},{range:[50,54],pts:6},{range:[55,59],pts:8},
                {range:[60,64],pts:10},{range:[65,69],pts:11},{range:[70,74],pts:12},
                {range:[75,79],pts:13} ],
        totChol: [
            {ageBracket:[20,39],breaks:[{max:159,pts:4},{max:199,pts:3},{max:239,pts:2},{max:279,pts:1},{max:1000,pts:0}]},
            {ageBracket:[40,49],breaks:[{max:159,pts:3},{max:199,pts:2},{max:239,pts:1},{max:279,pts:0},{max:1000,pts:-1}]},
            {ageBracket:[50,59],breaks:[{max:159,pts:2},{max:199,pts:1},{max:239,pts:0},{max:279,pts:-1},{max:1000,pts:-2}]},
            {ageBracket:[60,69],breaks:[{max:159,pts:1},{max:199,pts:0},{max:239,pts:-1},{max:279,pts:-2},{max:1000,pts:-3}]},
            {ageBracket:[70,79],breaks:[{max:159,pts:0},{max:199,pts:-1},{max:239,pts:-2},{max:279,pts:-3},{max:1000,pts:-4}]}
        ],
        hdl: [ {max:35,pts:2},{max:45,pts:1},{max:50,pts:0},{max:60,pts:-1},{max:1000,pts:-2} ],
        sbp: [
            {treated: true,  breaks:[{max:120,pts:0},{max:130,pts:3},{max:140,pts:4},{max:160,pts:5},{max:1000,pts:6}]},
            {treated: false, breaks:[{max:120,pts:0},{max:130,pts:1},{max:140,pts:2},{max:160,pts:3},{max:1000,pts:4}]}
        ],
        smoker:  { pts: smoker ? 2 : 0 },
        diabetes:{ pts: diabetes ? 2 : 0 }
        },
        female: {
        age:   [ {range:[20,34],pts:-7},{range:[35,39],pts:-3},{range:[40,44],pts:0},
                {range:[45,49],pts:3},{range:[50,54],pts:6},{range:[55,59],pts:8},
                {range:[60,64],pts:10},{range:[65,69],pts:12},{range:[70,74],pts:14},
                {range:[75,79],pts:16} ],
        totChol: [
            {ageBracket:[20,39],breaks:[{max:159,pts:4},{max:199,pts:3},{max:239,pts:2},{max:279,pts:1},{max:1000,pts:1}]},
            {ageBracket:[40,49],breaks:[{max:159,pts:3},{max:199,pts:2},{max:239,pts:1},{max:279,pts:0},{max:1000,pts:0}]},
            {ageBracket:[50,59],breaks:[{max:159,pts:2},{max:199,pts:1},{max:239,pts:0},{max:279,pts:-1},{max:1000,pts:-1}]},
            {ageBracket:[60,69],breaks:[{max:159,pts:1},{max:199,pts:0},{max:239,pts:-1},{max:279,pts:-2},{max:1000,pts:-2}]},
            {ageBracket:[70,79],breaks:[{max:159,pts:1},{max:199,pts:0},{max:239,pts:-1},{max:279,pts:-2},{max:1000,pts:-3}]}
        ],
        hdl: [ {max:35,pts:2},{max:45,pts:1},{max:50,pts:0},{max:60,pts:-1},{max:1000,pts:-2} ],
        sbp: [
            {treated: true,  breaks:[{max:120,pts:0},{max:130,pts:3},{max:140,pts:4},{max:160,pts:5},{max:1000,pts:6}]},
            {treated: false, breaks:[{max:120,pts:0},{max:130,pts:1},{max:140,pts:2},{max:160,pts:3},{max:1000,pts:4}]}
        ],
        smoker:  { pts: smoker ? 2 : 0 },
        diabetes:{ pts: diabetes ? 4 : 0 }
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
        Math.min( Math.max(...Object.keys(riskTables[male?'male':'female']).map(Number)), pts ),
        Math.min(...Object.keys(riskTables[male?'male':'female']).map(Number))
    ).toString();
    let risk = riskTables[male?'male':'female'][key];
    if (missing.length > 0) 
    {
        breakdown.push(`<span style='color:orange'>Partial score: missing ${missing.join(', ')}. Result may be underestimated.</span>`);
    }
    return { score: risk, max: 30, points: pts, breakdown };
}

function compute_qSOFA(p) 
{
    let score = 0;
    let breakdown = [];

    const rr = p.getObservationsByCategory('vital-signs').filter(o=>o.code?.coding?.some(c=>c.code==='9279-1')).reduce((m,o)=>Math.max(m,o.valueQuantity.value),0);
    if (rr >= 22) { score++; breakdown.push('RR ≥22: +1'); }
    { 
        score++; 
        breakdown.push('RR ≥22: +1'); 
    }

    const sbp = getLatestBPComponent(p, '8480-6');
    if (sbp <= 100) 
    {
        score++; 
        breakdown.push('SBP ≤100: +1'); 
    }

    const mentation = p.getActiveConditions().some(c => matchByCodeOrText(c, CONFUSION_CODES, ['confus','deliri']));
    if (mentation) 
    { 
        score++; 
        breakdown.push('Altered mentation: +1'); 
    }
    return { score, breakdown };
}


function getLatestBPComponent(p, loinc) 
{
    const list = p.getObservationsByCategory('vital-signs')
                    .filter(o => Array.isArray(o.component));
    let latestVal = null;
    list.forEach(o => {
        const c = o.component.find(c => c.code?.coding?.some(cd => cd.code === loinc));
        if (c) latestVal = latestVal === null ? c.valueQuantity.value : Math.max(latestVal, c.valueQuantity.value);
    });
    return latestVal;
}





function getLatestVital(p, m) 
{
    const obsCat = p.getObservationsByCategory('vital-signs');
    let list;
    if (m.component) 
    {
        list = obsCat.filter(o => Array.isArray(o.component) && o.component.some(c => c.code?.coding?.some(cd => cd.code === m.loinc)));
        if (!list.length) return null;
        const latest = list.reduce((a,b) => new Date(b.effectiveDateTime) > new Date(a.effectiveDateTime) ? b : a);
        const comp = latest.component.find(c => c.code?.coding?.some(cd => cd.code === m.loinc));
        return comp?.valueQuantity?.value || null;
    } 
    else 
    {
        list = obsCat.filter(o => o.code?.coding?.some(cd => cd.code === m.loinc));
        if (!list.length) return null;
        const latest = list.reduce((a,b) => new Date(b.effectiveDateTime) > new Date(a.effectiveDateTime) ? b : a);
        return latest.valueQuantity?.value || null;
    }
}

function createTooltip(id) {
    return d3.select('body')
        .append('div')
        .attr('id', id)
        .style('position', 'absolute')
        .style('pointer-events', 'none')
        .style('background', 'rgba(0, 0, 0, 0.8)')
        .style('color', '#fff')
        .style('padding', '6px')
        .style('border-radius', '4px')
        .style('font-size', '12px')
        .style('display', 'none');
}

function renderDashboard(pats) 
{
    const cont = d3.select('#dashboard');
    const maxCha = 9, maxHasb = 6;
    const arc = d3.arc().innerRadius(30).outerRadius(45).startAngle(-Math.PI/2);
    const colorScale = d3.scaleThreshold().domain([2,4]).range(['#66c2a5','#fc8d62','#e78ac3']);

    const gaugeLabels = [
        { label: 'Stroke Risk (CHA2DS2VASc)', key: 'cha', max: maxCha },
        { label: 'Bleed Risk (HAS-BLED)', key: 'hasb', max: maxHasb },
        { label: 'Comorbidity (CCI)', key: 'cci', max: 37 },
        { label: '10-Year CHD Risk (Framingham)', key: 'framingham', max: 30 },
        { label: 'Sepsis Risk (qSOFA)', key: 'qsofa', max: 3 }
    ];

    const cards = cont.selectAll('.patient').data(pats).join('div').attr('class','patient');
    cards.append('div').attr('class','patient-name').text(d => d.name);
    const groups = cards.append('div').attr('class','gauges');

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
        .each(function(cfg, i) 
        {
            let labelLines = cfg.label.length > 22 && cfg.label.includes('(')
                ? [cfg.label.split('(')[0].trim(), cfg.label.split('(')[1].replace(')', '').trim()]
                : [cfg.label];
            
            labelLines.forEach((line, j) => 
            {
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
            
            const gaugeTooltip = createTooltip('gauge-tooltip');
            d3.select(this).on('mouseover', function(event) {
                let tooltipContent = `<strong>${cfg.label}</strong><br>${cfg.description}<br><br>`;
                if (cfg.breakdown && cfg.breakdown.length) {
                    tooltipContent += "<strong>Breakdown:</strong><br>" + cfg.breakdown.join('<br>');
                }
                
                gaugeTooltip.html(tooltipContent)
                    .style('display', 'block')
                    .style('top', `${event.pageY + 10}px`)
                    .style('left', `${event.pageX + 10}px`);
            }).on('mousemove', function(event) {
                gaugeTooltip
                    .style('top', `${event.pageY + 10}px`)
                    .style('left', `${event.pageX + 10}px`);
            }).on('mouseout', function() {
                gaugeTooltip.style('display', 'none');
            });
        });
}

function renderConditionChart(pats) 
{
    const map = {};
    pats.forEach(d => d.p.getActiveConditions().forEach(c => 
    {
        const name = c.code?.text || 'Unknown';
        if (!map[name]) 
        {
            map[name] = { count: 0, patients: [] };
        }
        if (!map[name].patients.includes(d.name)) 
        {
            map[name].patients.push(d.name);
            map[name].count++;
        }
    }));

    const excludedConditions = [
        'Full-time employment (finding)',
        'Received higher education (finding)',
        'Educated to high school level (finding)'
    ];
    const arr = Object.entries(map)
        .map(([condition, info]) => ({ condition, count: info.count, patients: info.patients }))
        .filter(d => !excludedConditions.includes(d.condition))
        .sort((a,b) => b.count - a.count)
        .slice(0,10);


    const m={top:5,right:100,bottom:50,left:300}, w=1000-m.left-m.right, h=arr.length*32;
    const svg = d3.select('#condition-chart').html('').append('svg')
        .attr('width',w+m.left+m.right).attr('height',h+m.top+m.bottom)
        .append('g').attr('transform',`translate(${m.left},${m.top})`);
    const x = d3.scaleLinear().domain([0,d3.max(arr,d=>d.count)]).range([0,w]);
    const y = d3.scaleBand().domain(arr.map(d=>d.condition)).range([0,h]).padding(0.18);


    const defs = svg.append('defs');
    const barGradient = defs.append('linearGradient')
        .attr('id', 'bar-gradient')
        .attr('x1', '0%').attr('y1', '0%')
        .attr('x2', '100%').attr('y2', '0%');
    barGradient.append('stop').attr('offset', '0%').attr('stop-color', '#36b3c9'); 
    barGradient.append('stop').attr('offset', '100%').attr('stop-color', '#32127A');


    svg.append('g').attr('transform',`translate(0,${h})`).call(d3.axisBottom(x).ticks(5))
        .selectAll('text').style('font-family','Segoe UI, Arial, Helvetica Neue, sans-serif').style('font-size','12px').style('font-weight','400');
    
    svg.append('g').call(d3.axisLeft(y))
        .selectAll('text')
        .style('font-family','Segoe UI, Arial, Helvetica Neue, sans-serif')
        .style('font-size','12px')
        .style('font-weight','400')
        .style('text-anchor','end')
        .attr('x', 0)
        .attr('dx', '-0.5em');


    svg.selectAll('.bar').data(arr).join('rect')
        .attr('class','bar')
        .attr('y',d=>y(d.condition))
        .attr('height',y.bandwidth()-4)
        .attr('width',d=>x(d.count))
        .attr('x',0)
        .attr('rx',8)
        .attr('fill','url(#bar-gradient)')
        .style('filter', 'drop-shadow(0 2px 4px rgba(50,18,122,0.10))')
        .on('mouseover', function(event, d) {
        d3.select(this).transition().duration(100).attr('height', y.bandwidth());
        tooltip.html(`
            <strong>${d.condition}</strong><br/>
            Count: ${d.count}<br/>
            Patients:<br/>${d.patients.join('<br/>')}
        `).style('visibility','visible');
        })
        .on('mousemove', event => tooltip.style('top',`${event.pageY+10}px`).style('left',`${event.pageX+10}px`))
        .on('mouseout', function() {
        d3.select(this).transition().duration(100).attr('height', y.bandwidth()-4);
        tooltip.style('visibility','hidden');
        });


    svg.selectAll('.bar-label').data(arr).join('text')
        .attr('class','bar-label')
        .attr('x',d=>x(d.count)+18)
        .attr('y',d=>y(d.condition) + y.bandwidth()/2)
        .attr('text-anchor','start')
        .text(d=>d.count);
    }

    function renderVitalsChart(pats) 
    {
        const width = 200, height = 20;
        const container = d3.select('#vitals-chart').html('').append('div').attr('class', 'vitals-grid');
        
        pats.forEach(d => 
        {
            const card = container.append('div').attr('class', 'patient-vitals');
            card.append('div').attr('class', 'patient-name').text(d.name);

            vitalsMetrics.forEach(m => 
            {
                const val = getLatestVital(d.p, m);
                const svg = card.append('svg')
                    .attr('class', 'vital-bar')
                    .attr('width', width + 80)
                    .attr('height', height + 50)
                    .on('mouseover', () => tooltip.style('visibility', 'visible'))
                    .on('mousemove', event => tooltip.style('top', `${event.pageY+10}px`).style('left', `${event.pageX+10}px`))
                    .on('mouseout', () => tooltip.style('visibility', 'hidden'));
                
                svg.append('text')
                    .attr('x', 0)
                    .attr('y', 12)
                    .text(m.label)
                    .attr('class', 'axis-label');
                
                const xScale = d3.scaleLinear()
                    .domain([m.range[0], m.range[1]])
                    .range([0, width])
                    .clamp(true);

                let bgColor = '#e5f5e0'; 
                if (val !== null) 
                {
                    let dangerScore;
                    if (val < m.range[0]) 
                    {
                        dangerScore = Math.min(1, (m.range[0] - val) / (m.range[1] - m.range[0]));
                    } 
                    else if (val > m.range[1]) 
                    {
                        dangerScore = Math.min(1, (val - m.range[1]) / (m.range[1] - m.range[0]));
                    } 
                    else 
                    {
                        dangerScore = 0;
                    }
                    
                    bgColor = d3.interpolateRgb('#e5f5e0', '#fde0dd')(dangerScore);
                }
                
                const barRect = svg.append('rect')
                    .attr('x', 0)
                    .attr('y', 20)
                    .attr('width', width)
                    .attr('height', height)
                    .attr('fill', bgColor)
                    .on('mouseover', function(event) 
                    {
                        if (val !== null) 
                        {
                            tooltip.html(`
                                <strong>${m.label}</strong><br/>
                                Value: ${val}<br/>
                                Normal range: ${m.range[0]}–${m.range[1]}
                            `).style('visibility', 'visible');
                        } 
                        else 
                        {
                            tooltip.html(`
                                <strong>${m.label}</strong><br/>
                                No Data<br/>
                                Normal range: ${m.range[0]}–${m.range[1]}
                            `).style('visibility', 'visible');
                        }
                    })
                    .on('mousemove', function(event) 
                    {
                        tooltip.style('top', `${event.pageY+10}px`).style('left', `${event.pageX+10}px`);
                    })
                    .on('mouseout', function() 
                    {
                        tooltip.style('visibility', 'hidden');
                    });

                if (val !== null) 
                {
                    const color = val < m.range[0] || val > m.range[1] ? '#de2d26' : '#31a354';
                    svg.append('circle')
                        .attr('cx', xScale(val))
                        .attr('cy', height/2 + 20)
                        .attr('r', 6)
                        .attr('fill', color);
                } 
                else 
                {
                    svg.append('text')
                        .attr('x', width/2)
                        .attr('y', height/2 + 25)
                        .attr('text-anchor', 'middle')
                        .text('No Data')
                        .attr('class', 'axis-label');
                }
            });
        });
    }



let selectedPatientFilePath = '';


const patientFiles = [
    { filepath: '../patients/Aaron697_Labadie908_aaa9f0de-a3eb-e820-f39c-e961faa40dfa.json' },
    { filepath: '../patients/Kimberlee228_Milagros256_Marks830_ad050946-1ddd-29f7-5181-012074b1ed25.json' },
    { filepath: '../patients/Moshe758_Jakubowski832_4274ded6-f901-598e-f1e5-cef8b32217b7.json' },
];

function initializePatientDropdown(retries = 3) {
    // Fire-fix for the dropdown not loading
        let dropdown = document.getElementById('patient-dropdown');
        if (!dropdown) 
        {
            if (retries > 0) 
            {
                console.warn("Dropdown not found, retrying...");
                return setTimeout(() => initializePatientDropdown(retries - 1), 100);
            } 
            else 
            {
                console.error("Dropdown element not found after retries.");
                return;
            }
        }
        console.log('Dropdown ready, initializing...');
        dropdown.innerHTML = '';
        const defaultOption = document.createElement('option');
        defaultOption.value = 'all';
        defaultOption.textContent = 'All Patients';
        dropdown.appendChild(defaultOption);
    
    patientFiles.forEach(patient => {
        const option = document.createElement('option');
        option.value = patient.filepath;
        
        const filepathParts = patient.filepath.split('/');
        const filenameWithExt = filepathParts[filepathParts.length - 1];
        const filename = filenameWithExt.replace('.json', '');
        
        const formattedName = filename.replace(/_/g, ' ')
            .split(' ')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
        
        option.textContent = formattedName;
        dropdown.appendChild(option);
    });
    
    dropdown.addEventListener('change', async function(event) {
        selectedPatientFilePath = event.target.value;
        console.log('Selected patient file path:', selectedPatientFilePath);
        
        const container = document.getElementById('patient-info-container');
        const existingCards = container.querySelectorAll('.patient-details-container');
        existingCards.forEach(card => card.remove());
        d3.select('#dashboard').html('');
        d3.select('#condition-chart').html('');
        d3.select('#vitals-chart').html('');
    
        if (selectedPatientFilePath === 'all') {
            const result = await FHIRLightPatientLoader.loadPatients(_patient_bundle_location, { batchSize: 50, continueOnError: false });
            const pats = result.patients.map(p => ({
                p,
                name: p.name?.text || [p.name?.given?.join(' '), p.name?.family].filter(Boolean).join(' ')
            }));
            renderDashboard(pats);
            renderConditionChart(pats);
            renderVitalsChart(pats);
            loadAllPatients(); 
        } else 
        {
            loadPatientData(selectedPatientFilePath); 
            const currentPatient = await FHIRLightPatientLoader.loadPatient(selectedPatientFilePath);
            const pats = [{p: currentPatient, name: currentPatient.name?.text || [currentPatient.name?.given?.join(' '), currentPatient.name?.family].filter(Boolean).join(' ')}];
            renderDashboard(pats);
            renderConditionChart(pats);
            renderVitalsChart(pats);
        }
        
    });
}

function loadPatientData(filepath) {
    
    fetch(filepath)
        .then(response => {
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            return response.json();
        })
        .then(data => {
            displayPatientData(data);
        })
        .catch(error => {
            console.error('Error loading patient data:', error);
            document.getElementById('patient-info-container').innerHTML = 
                `<div class="error-message">Error loading patient data. Please try again.</div>`;
        });
}

function displayPatientData(patientData) {
    const container = document.getElementById('patient-info-container');
    
    let patient = patientData;
    
    if (patientData.resourceType === 'Bundle' && patientData.entry && patientData.entry.length > 0) {
        const patientEntry = patientData.entry.find(entry => 
            entry.resource && entry.resource.resourceType === 'Patient'
        );
        
        if (patientEntry && patientEntry.resource) {
            patient = patientEntry.resource;
        }
    }
    
    let firstName = '';
    let additionalNames = [];
    let familyName = '';
    let prefix = '';

    if (patient.name && patient.name.length > 0) {
        const officialName = patient.name.find(name => name.use === 'official') || patient.name[0];
        
        if (officialName.given && officialName.given.length > 0) {
            firstName = officialName.given[0];
            if (officialName.given.length > 1) {
                additionalNames = officialName.given.slice(1);
            }
        }
        
        familyName = officialName.family || '';
        prefix = officialName.prefix ? officialName.prefix[0] || '' : '';
    }
    
    const firstLetter = firstName ? firstName.charAt(0) : (familyName ? familyName.charAt(0) : 'P');
    
    const fullName = [
        prefix,
        firstName,
        ...additionalNames,
        familyName
    ].filter(Boolean).join(' ');
    
    const gender = patient.gender || 'Unknown';
    const birthDate = patient.birthDate || 'Unknown';
    const id = patient.id || 'Unknown';
    
    let age = 'Unknown';
    if (birthDate !== 'Unknown') {
        const today = new Date();
        const birthDateObj = new Date(birthDate);
        
        let calculatedAge = today.getFullYear() - birthDateObj.getFullYear();
        const monthDifference = today.getMonth() - birthDateObj.getMonth();
        
        if (monthDifference < 0 || (monthDifference === 0 && today.getDate() < birthDateObj.getDate())) {
            calculatedAge--;
        }
        
        age = calculatedAge;
    }
    
    let race = 'Unknown';
    let ethnicity = 'Unknown';
    
    if (patient.extension) {
        const raceExt = patient.extension.find(ext => 
            ext.url === 'http://hl7.org/fhir/us/core/StructureDefinition/us-core-race'
        );
        
        if (raceExt && raceExt.extension) {
            const raceTextExt = raceExt.extension.find(ext => ext.url === 'text');
            if (raceTextExt && raceTextExt.valueString) {
                race = raceTextExt.valueString;
            }
        }
        
        const ethnicityExt = patient.extension.find(ext => 
            ext.url === 'http://hl7.org/fhir/us/core/StructureDefinition/us-core-ethnicity'
        );
        
        if (ethnicityExt && ethnicityExt.extension) {
            const ethnicityTextExt = ethnicityExt.extension.find(ext => ext.url === 'text');
            if (ethnicityTextExt && ethnicityTextExt.valueString) {
                ethnicity = ethnicityTextExt.valueString;
            }
        }
    }
    
    let html = `
        <div class="patient-details">
            <div class="patient-header" style="grid-column: 1 / -1;">
                <div class="patient-avatar">${firstLetter}</div>
                <div class="patient-info">
                    <h2 class="patient-name">${fullName}</h2>
                    <p class="patient-subtitle">${id}</p>
                </div>
            </div>
            
            <div class="detail-card">
                <h3>Demographics</h3>
                <p><strong>Gender:</strong> ${gender}</p>
                <p><strong>Birth Date:</strong> ${birthDate}</p>
                <p><strong>Age:</strong> ${age !== 'Unknown' ? `${age} years` : 'Unknown'}</p>
                <p><strong>Race:</strong> ${race}</p>
                <p><strong>Ethnicity:</strong> ${ethnicity}</p>
            </div>
            
            <div class="detail-card">
                <h3>Contact Information</h3>
                <p><strong>First Name:</strong> ${firstName}</p>
                ${additionalNames.length > 0 ? `<p><strong>Middle Name(s):</strong> ${additionalNames.join(' ')}</p>` : ''}
                <p><strong>Family Name:</strong> ${familyName}</p>
            </div>
        </div>
    `;
    
    const detailsContainer = document.createElement('div');
    detailsContainer.className = 'patient-details-container';
    detailsContainer.innerHTML = generatePatientHTML(patientData);
    container.appendChild(detailsContainer);
}

function loadAllPatients() {
    const container = document.getElementById('patient-info-container');
    const patientCards = container.querySelectorAll('.patient-details-container');
    patientCards.forEach(card => card.remove());

    patientFiles.forEach(patient => {
        const filepath = patient.filepath;

        fetch(filepath)
            .then(response => {
                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                return response.json();
            })
            .then(data => {
                displayPatientCard(data, container);
            })
            .catch(error => {
                console.error('Error loading patient data:', error);
                const errorDiv = document.createElement('div');
                errorDiv.className = 'error-message';
                errorDiv.textContent = `Error loading file: ${filepath}`;
                container.appendChild(errorDiv);
            });
    });
}

function displayPatientCard(patientData, container) {

    const detailsContainer = document.createElement('div');
    detailsContainer.className = 'patient-details-container';
    detailsContainer.innerHTML = generatePatientHTML(patientData);
    container.appendChild(detailsContainer);
}

function generatePatientHTML(patientData) {
    let patient = patientData;

    if (patientData.resourceType === 'Bundle' && patientData.entry) {
        const entry = patientData.entry.find(e => e.resource?.resourceType === 'Patient');
        if (entry) patient = entry.resource;
    }

    let firstName = '', additionalNames = [], familyName = '', prefix = '';
    if (patient.name?.length > 0) {
        const official = patient.name.find(n => n.use === 'official') || patient.name[0];
        if (official.given?.length > 0) {
            firstName = official.given[0];
            additionalNames = official.given.slice(1);
        }
        familyName = official.family || '';
        prefix = official.prefix?.[0] || '';
    }

    const firstLetter = firstName ? firstName[0] : (familyName ? familyName[0] : 'P');
    const fullName = [prefix, firstName, ...additionalNames, familyName].filter(Boolean).join(' ');
    const gender = patient.gender || 'Unknown';
    const birthDate = patient.birthDate || 'Unknown';
    const id = patient.id || 'Unknown';

    let age = 'Unknown';
    if (birthDate !== 'Unknown') {
        const today = new Date();
        const birth = new Date(birthDate);
        age = today.getFullYear() - birth.getFullYear();
        const m = today.getMonth() - birth.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    }

    let race = 'Unknown', ethnicity = 'Unknown';
    const getTextExt = (url) =>
        patient.extension?.find(ext => ext.url === url)?.extension?.find(ext => ext.url === 'text')?.valueString;

    race = getTextExt('http://hl7.org/fhir/us/core/StructureDefinition/us-core-race') || race;
    ethnicity = getTextExt('http://hl7.org/fhir/us/core/StructureDefinition/us-core-ethnicity') || ethnicity;

    return `
        <div class="patient-details">
            <div class="patient-header" style="grid-column: 1 / -1;">
                <div class="patient-avatar">${firstLetter}</div>
                <div class="patient-info">
                    <h2 class="patient-name">${fullName}</h2>
                    <p class="patient-subtitle">${id}</p>
                </div>
            </div>

            <div class="detail-card">
                <h3>Demographics</h3>
                <p><strong>Gender:</strong> ${gender}</p>
                <p><strong>Birth Date:</strong> ${birthDate}</p>
                <p><strong>Age:</strong> ${age !== 'Unknown' ? `${age} years` : 'Unknown'}</p>
                <p><strong>Race:</strong> ${race}</p>
                <p><strong>Ethnicity:</strong> ${ethnicity}</p>
            </div>

            <div class="detail-card">
                <h3>Contact Information</h3>
                <p><strong>First Name:</strong> ${firstName}</p>
                ${additionalNames.length > 0 ? `<p><strong>Middle Name(s):</strong> ${additionalNames.join(' ')}</p>` : ''}
                <p><strong>Family Name:</strong> ${familyName}</p>
            </div>
        </div>
    `;
}

