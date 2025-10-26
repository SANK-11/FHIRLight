let pathwaysPatient = null;

document.addEventListener('DOMContentLoaded', function() {
  initPathways();
});

function initPathways() {
  const dropdown = document.getElementById('patient-dropdown');
  if (dropdown) {
    dropdown.addEventListener('change', function(event) {
      const filepath = event.target.value;
      if (filepath) {
        loadPathwaysData(filepath);
      }
    });
  }
  const defaultValue = dropdown.value;
  if (defaultValue) {
    loadPathwaysData(defaultValue);
  }
}

async function loadPathwaysData(filepath) {
  try {
    const pathParts = filepath.split('/');
    const fileName = pathParts[pathParts.length - 1];
    
    console.log('Loading pathways data for:', filepath);
    
    pathwaysPatient = await FHIRLightPatientLoader.loadPatient(filepath);
    
    drawDiagnosticPathways();
    
    console.log('Pathways data loaded successfully');
  } catch (error) {
    console.error('Error loading pathways data:', error);
    d3.select('#pathways-chart')
      .html('')
      .append('p')
      .style('color', 'red')
      .text('⚠️ Unable to load patient data for pathways visualization.');
  }
}

function drawDiagnosticPathways() {
  const container = d3.select('#pathways-chart');
  container.selectAll('*').remove();
  
  const patient = pathwaysPatient;
  if (!patient) {
    container.append('p').text('No patient selected for pathways visualization.');
    return;
  }
  
  const diagnosticReports = patient.diagnosticReports || [];
  const imagingStudies = patient.imagingStudies || [];
  const conditions = patient.conditions || [];
  
  const symptomMap = new Map();
  for (const cond of conditions) {
    const symptom = cond.code?.text;
    if (!symptom || symptom.toLowerCase().includes('finding')) continue;
    
    const encId = cond.encounter?.reference?.split('/').pop();
    const related = [
      ...diagnosticReports
        .filter(r => r.encounter?.reference?.includes(encId))
        .map(r => r.code?.text),
      ...imagingStudies
        .filter(i => i.encounter?.reference?.includes(encId))
        .map(i => i.procedureCode?.[0]?.text),
    ].filter(t => t && !t.toLowerCase().includes('note'));
    
    if (!symptomMap.has(symptom)) symptomMap.set(symptom, new Set());
    related.forEach(test => symptomMap.get(symptom).add(test));
  }
  
  if (symptomMap.size === 0) {
    container
      .append('p')
      .text('No diagnostic pathways found for this patient.');
    return;
  }
  
  const children = [];
  symptomMap.forEach((tests, symptom) => {
    const testNodes = Array.from(tests).map(test => ({
      name: test,
      children: [{ name: `Diagnosis for ${symptom}` }]
    }));
    
    children.push(
      testNodes.length 
        ? { name: symptom, children: testNodes } 
        : { name: symptom }
    );
  });
  
  const data = { name: 'Pathway', children };
  
  const symptoms = Array.from(symptomMap.keys());
  const colorInterpolator = d3
    .scaleLinear()
    .domain([0, 0.5, 1])
    .range(['#008292', '#B3446C', '#32127A'])
    .interpolate(d3.interpolateRgb);
    
  const colorMap = new Map(
    symptoms.map((s, i) => {
      const t = i / Math.max(1, symptoms.length - 1);
      return [s, colorInterpolator(t)];
    })
  );
  
  const header = container
    .append('div')
    .style('text-align', 'center')
    .style('font-family', "'Poppins',sans-serif")
    .style('margin-bottom', '8px');
    
  header
    .append('h2')
    .style('margin', '0')
    .style('font-size', '24px')
    .style('font-weight', '700')
    .style('color', '#000')
    .text('Diagnostic Pathways Overview');
    
  header
    .append('h3')
    .style('margin', '4px 0 6px')
    .style('font-size', '14px')
    .style('color', '#444')
    .text('Symptom->Test->Diagnostic');
    
  header
    .append('p')
    .style('margin', '4px 0 6px')
    .style('font-size', '14px')
    .style('color', '#444')
    .text('Hover to highlight • Click slices to zoom • Reset to full view');
    
  header
    .append('button')
    .text('🔄 Reset')
    .style('padding', '6px 18px')
    .style('border', 'none')
    .style('border-radius', '8px')
    .style('cursor', 'pointer')
    .style('font-weight', '600')
    .style('color', '#fff')
    .style('background', 'linear-gradient(90deg,#008292 0%,#B3446C 50%,#32127A 100%)')
    .on('click', drawDiagnosticPathways);
  
  const width = 500;
  const radius = width / 2;
  
  const svg = container
    .append('svg')
    .attr('viewBox', `${-radius} ${-radius} ${width} ${width + 60}`)
    .attr('width', width)
    .attr('height', width + 60)
    .style('display', 'block')
    .style('margin', '0 auto')
    .style('font', "12px 'Poppins',sans-serif");
  
  const root = d3.partition()
    .size([2 * Math.PI, radius])
    (d3.hierarchy(data)
      .sum(d => d.children ? 0 : 1));
  
  const arc = d3.arc()
    .startAngle(d => d.x0)
    .endAngle(d => d.x1)
    .innerRadius(d => d.y0)
    .outerRadius(d => d.y1)
    .padAngle(0.005)
    .padRadius(radius / 2);
  
  const g = svg.append('g');
  const paths = g
    .selectAll('path')
    .data(root.descendants())
    .enter()
    .append('path')
    .each(d => d.current = d)
    .attr('fill', d => {
      if (d.depth === 0) return '#f0efed';
      let n = d;
      while (n.depth > 1) n = n.parent;
      const base = colorMap.get(n.data.name);
      return d.depth === 1 ? base : d3.color(base).brighter(d.depth * 0.5);
    })
    .attr('stroke', 'white')
    .attr('stroke-width', 1)
    .attr('d', arc)
    .on('mouseover', (e, d) => {
      highlight(d);
      tip.show(d.data.name, e.pageX, e.pageY);
    })
    .on('mousemove', (e) => tip.move(e.pageX, e.pageY))
    .on('mouseout', () => {
      reset();
      tip.hide();
    })
    .on('click', (e, d) => zoom(d));
  
  function zoom(p) {
    root.each(d => d.target = {
      x0: Math.max(0, Math.min(1, (d.x0 - p.x0) / (p.x1 - p.x0))) * 2 * Math.PI,
      x1: Math.max(0, Math.min(1, (d.x1 - p.x0) / (p.x1 - p.x0))) * 2 * Math.PI,
      y0: Math.max(0, d.y0 - p.y0),
      y1: Math.max(0, d.y1 - p.y0)
    });
    
    const t = g.transition().duration(750);
    paths.transition(t)
      .attrTween('d', d => {
        const i = d3.interpolate(d.current, d.target);
        return t => arc(d.current = i(t));
      });
  }
  
  function highlight(node) {
    const active = new Set();
    let n = node;
    while (n) {
      active.add(n);
      n = n.parent;
    }
    
    (function markKids(x) {
      if (x.children) x.children.forEach(c => {
        active.add(c);
        markKids(c);
      });
    })(node);
    
    paths.style('opacity', d => active.has(d) ? 1 : 0.3)
      .attr('stroke', d => active.has(d) ? '#00c3cc' : 'white')
      .attr('stroke-width', d => active.has(d) ? 2 : 1);
  }
  
  function reset() {
    paths.style('opacity', 1)
      .attr('stroke', 'white')
      .attr('stroke-width', 1);
  }
  
  const legend = container
    .append('div')
    .style('display', 'flex')
    .style('flex-wrap', 'wrap')
    .style('justify-content', 'center')
    .style('margin-top', '12px');
    
  symptoms.forEach(symptom => {
    legend
      .append('div')
      .style('display', 'flex')
      .style('align-items', 'center')
      .style('margin', '4px 8px')
      .html(`
        <div style="width:16px;height:16px;border-radius:50%;background:${colorMap.get(symptom)};margin-right:6px;"></div>
        <span style="font-size:13px;color:#000;">${symptom}</span>
      `);
  });
  
  const tip = (function() {
    let div = d3.select('#dp-tooltip');
    if (div.empty()) {
      div = d3.select('body')
        .append('div')
        .attr('id', 'dp-tooltip')
        .style('position', 'absolute')
        .style('pointer-events', 'none')
        .style('background', '#2c2c2c')
        .style('color', '#fff')
        .style('padding', '6px 10px')
        .style('border-radius', '4px')
        .style('font-size', '13px')
        .style('display', 'none');
    }
    
    return {
      show: (txt, x, y) => div
        .html(txt)
        .style('left', `${x + 10}px`)
        .style('top', `${y - 10}px`)
        .style('display', 'block'),
      move: (x, y) => div
        .style('left', `${x + 10}px`)
        .style('top', `${y - 10}px`),
      hide: () => div.style('display', 'none')
    };
  })();
}