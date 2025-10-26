let labPatientObj = null;

const labReferenceRanges = {
  'Hemoglobin': { low: 13.5, high: 17.5, unit: 'g/dL' },
  'WBC': { low: 4.5, high: 11.0, unit: '10^3/uL' },
  'Platelets': { low: 150, high: 450, unit: '10^3/uL' },
  'RBC': { low: 4.0, high: 5.5, unit: '10^6/uL' },
  'Hematocrit': { low: 38.8, high: 50.0, unit: '%' },
  'MCV': { low: 80.0, high: 100.0, unit: 'fL' },
  'MCH': { low: 27.0, high: 33.0, unit: 'pg' },
  'MCHC': { low: 32.0, high: 36.0, unit: 'g/dL' },
  'Neutrophils': { low: 40, high: 60, unit: '%' },
  'Lymphocytes': { low: 20, high: 40, unit: '%' }
};

document.addEventListener('DOMContentLoaded', function() {
  initLabMetrics();
});

function initLabMetrics() {
  const dropdown = document.getElementById('patient-dropdown');
  if (dropdown) {
    dropdown.addEventListener('change', function(event) {
      const filepath = event.target.value;
      if (filepath) {
        loadLabResults(filepath);
      }
    });
  }
  const defaultValue = dropdown.value;
  if (defaultValue) {
    loadLabResults(defaultValue);
  }
}

async function loadLabResults(filepath) {
  try {
    const pathParts = filepath.split('/');
    const fileName = pathParts[pathParts.length - 1];
    
    console.log('Loading lab results for:', fileName);
    
    labPatientObj = await FHIRLightPatientLoader.loadPatient(filepath);
    
    updateLabDashboard();
    
    console.log('Lab results loaded successfully');
  } catch (error) {
    console.error('Error loading lab results:', error);
    document.getElementById('lab-dashboard').innerHTML = 
      '<div class="lab-error-message">Error loading lab results. Please check the console for details.</div>';
  }
}

function calculateLabChange(oldValue, newValue) {
  const change = ((newValue - oldValue) / oldValue) * 100;
  return {
    value: change.toFixed(1),
    isIncrease: change > 0
  };
}

function updateLabDashboard() {
  const dashboard = d3.select('#lab-dashboard');
  dashboard.html('');

  const timeRange = document.getElementById('lab-time-range').value;
  const now = new Date();

  if (!labPatientObj) {
    dashboard.html('<div class="lab-error-message">No patient data loaded. Please select a patient.</div>');
    return;
  }

  const labResults = labPatientObj.getLabResults();
  if (!labResults || labResults.length === 0) {
    dashboard.html('<div class="lab-error-message">No lab results available for this patient.</div>');
    return;
  }

  let filteredResults = labResults;

  if (timeRange !== 'all') {
    const cutoff = new Date();
    if (timeRange === '1y') cutoff.setFullYear(now.getFullYear() - 1);
    else if (timeRange === '6m') cutoff.setMonth(now.getMonth() - 6);
    
    filteredResults = labResults.filter(result => 
      new Date(result.effectiveDateTime) >= cutoff
    );
  }

  const groupedResults = d3.group(filteredResults, d => d.code?.text);

  groupedResults.forEach((values, code) => {
    if (!values.length) return;

    const sortedResults = values.sort((a, b) => 
      new Date(a.effectiveDateTime) - new Date(b.effectiveDateTime)
    );
    
    const latest = sortedResults[sortedResults.length - 1];
    const previous = sortedResults.length > 1 ? sortedResults[sortedResults.length - 2] : null;

    if (!latest.valueQuantity?.value) return;

    const panel = dashboard.append('div').attr('class', 'lab-panel');
    
    panel.append('h3').text(code);

    const value = latest.valueQuantity?.value.toFixed(2);
    const unit = latest.valueQuantity?.unit;
    panel.append('div').attr('class', 'lab-value').text(`${value} ${unit}`);

    if (previous && previous.valueQuantity?.value) {
      const change = calculateLabChange(previous.valueQuantity?.value, latest.valueQuantity?.value);
      panel.append('div')
        .attr('class', 'lab-change ' + (change.isIncrease ? 'lab-increase' : 'lab-decrease'))
        .html(`${change.isIncrease ? '↑' : '↓'} ${Math.abs(change.value)}%`);
    }

    const svg = panel.append('svg')
      .attr('width', 320)
      .attr('height', 200);
      
    drawLabGraph(svg, sortedResults, code);
  });
}

function drawLabGraph(svg, values, testName) {
  const margin = {top: 30, right: 30, bottom: 50, left: 50};
  const width = +svg.attr('width') - margin.left - margin.right;
  const height = +svg.attr('height') - margin.top - margin.bottom;

  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const x = d3.scaleTime()
    .domain(d3.extent(values, d => new Date(d.effectiveDateTime)))
    .range([0, width]);

  const y = d3.scaleLinear()
    .domain([0, d3.max(values, d => d.valueQuantity?.value) * 1.2])
    .range([height, 0]);

  const clipId = `lab-clip-${testName.replace(/\s+/g, '-').toLowerCase()}`;
  svg.append("clipPath")
    .attr("id", clipId)
    .append("rect")
    .attr("width", 0)
    .attr("height", height);

  const area = d3.area()
    .x(d => x(new Date(d.effectiveDateTime)))
    .y0(height)
    .y1(d => y(d.valueQuantity?.value))
    .curve(d3.curveMonotoneX);

  const line = d3.line()
    .x(d => x(new Date(d.effectiveDateTime)))
    .y(d => y(d.valueQuantity?.value))
    .curve(d3.curveMonotoneX);

  const gradientId = `lab-gradient-${testName.replace(/\s+/g, '-').toLowerCase()}`;
  const gradient = svg.append("defs")
    .append("linearGradient")
    .attr("id", gradientId)
    .attr("x1", "0%")
    .attr("x2", "100%")
    .attr("y1", "0%")
    .attr("y2", "0%");

  gradient.append("stop").attr("offset", "0%")
    .attr("stop-color", "#B3446C");

  gradient.append("stop").attr("offset", "100%")
    .attr("stop-color", "#32127A");

  g.append("path")
    .datum(values)
    .attr("fill", `url(#${gradientId})`)
    .attr("opacity", 0.3)
    .attr("clip-path", `url(#${clipId})`)
    .attr("d", area);

  g.append("path")
    .datum(values)
    .attr("fill", "none")
    .attr("stroke", `url(#${gradientId})`)
    .attr("stroke-width", 3)
    .attr("clip-path", `url(#${clipId})`)
    .attr("d", line);

  svg.select("clipPath rect")
    .transition()
    .duration(2000)
    .ease(d3.easeLinear)
    .attr("width", width);

  g.selectAll('.lab-point')
    .data(values)
    .enter().append('circle')
    .attr('class', 'lab-point')
    .attr('cx', d => x(new Date(d.effectiveDateTime)))
    .attr('cy', d => y(d.valueQuantity?.value))
    .attr('r', 5)
    .attr('fill', 'white')
    .attr('stroke', '#32127A')
    .attr('stroke-width', 2)
    .on('mouseover', function(event, d) {
      const tooltip = d3.select('#lab-tooltip');
      tooltip.style('display', 'block')
        .style('left', (event.pageX + 10) + 'px')
        .style('top', (event.pageY - 20) + 'px')
        .html(`Date: ${new Date(d.effectiveDateTime).toLocaleDateString()}<br>Value: ${d.valueQuantity?.value.toFixed(1)} ${d.valueQuantity?.unit}`);
      
      d3.select(this).transition().attr('r', 7);
    })
    .on('mouseout', function() {
      d3.select('#lab-tooltip').style('display', 'none');
      d3.select(this).transition().attr('r', 5);
    });

  g.append("g")
    .attr("transform", `translate(0,${height})`)
    .call(d3.axisBottom(x).ticks(4).tickFormat(d3.timeFormat("%b %Y")))
    .selectAll("text")
    .style("text-anchor", "end")
    .attr("dx", "-0.8em")
    .attr("dy", "0.15em")
    .attr("transform", "rotate(-45)");

  g.append("g")
    .call(d3.axisLeft(y).ticks(4));
}