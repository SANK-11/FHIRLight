let allVitals = [];


const vitalCodes = {
    heartRate: '8867-4',
    respRate: '9279-1',
    systolicBP: '8480-6',
    diastolicBP: '8462-4',
    bmi: '39156-5',
    weight: '29463-7',
    height: '8302-2'
};

const gaugeConfig = {
    width: 280,
    height: 220,
    centerX: 140,
    centerY: 160,
    innerRadius: 60,
    outerRadius: 80,
    needleRadius: 50,
    startAngle: -Math.PI/2,
    endAngle: Math.PI/2,
    gradient: {
        id: 'gauge-gradient',
        colors: ['#008292', '#B3446C']
    }
};

const selectedVitalsByText = ["temperature", "respiratory rate", "blood pressure", "weight", "height", "bmi", "systolic", "diastolic"];

const monthRanges = { '6m': 6, '3m': 3, '1m': 1 };

const normalRanges = {
    heartRate: [60, 100],
    respRate: [12, 18],
    systolicBP: [90, 120],
    diastolicBP: [60, 80],
    bmi: [18.5, 24.9]
};
const gaugeRanges = {
    heartRate: [40, 120],
    respRate: [8, 22],
    systolicBP: [70, 140],
    diastolicBP: [40, 100],
    bmi: [15, 35] 
};
const warningThresholds = {
    heartRate: 0.2,
    respRate: 0.2,
    systolicBP: 0.2,
    diastolicBP: 0.2,
    bmi: 0.4  
};
async function initializeVitalsDashboard() {
    console.log("Initializing vitals dashboard");
    d3.selectAll("#attribute-select, #time-range-select")
        .on("change", updateDashboard);
        
    document.getElementById('patient-dropdown').addEventListener('change', async function() {
        await loadVitalsForPatient(selectedPatientFilePath);
        console.log("Patient changed to:", selectedPatientFilePath);
    });
    
    if (selectedPatientFilePath) {
        await loadVitalsForPatient(selectedPatientFilePath);
        console.log("Initial load of vitals for patient:", selectedPatientFilePath);
    }
}
async function loadVitalsForPatient(filepath) {
    try {
        const patient = await FHIRLightPatientLoader.loadPatient(filepath);
        
        const vitals = patient.getVitals(); 
        
        allVitals = vitals
            .map(vital => {
                if (vital.component) {
                    const systolic = vital.component.find(c => 
                        c.code?.coding?.[0]?.code === '8480-6' || 
                        c.code?.text?.toLowerCase().includes('systolic')
                    );
                    const diastolic = vital.component.find(c => 
                        c.code?.coding?.[0]?.code === '8462-4' || 
                        c.code?.text?.toLowerCase().includes('diastolic')
                    );
                    
                    return [
                        systolic && {
                            code: '8480-6',
                            value: systolic.valueQuantity?.value,
                            time: new Date(vital.effectiveDateTime),
                            display: 'Systolic Blood Pressure'
                        },
                        diastolic && {
                            code: '8462-4',
                            value: diastolic.valueQuantity?.value,
                            time: new Date(vital.effectiveDateTime),
                            display: 'Diastolic Blood Pressure'
                        }
                    ].filter(Boolean);
                }
                
                return {
                    code: vital.code?.coding?.[0]?.code || '',
                    value: vital.valueQuantity?.value || null,
                    time: new Date(vital.effectiveDateTime),
                    display: vital.code?.coding?.[0]?.display || vital.code?.text
                };
            })
            .flat()
            .filter(obs => {
                if (!obs.code || obs.value === null) return false;
                
                const isVitalCode = Object.values(vitalCodes).includes(obs.code);
                
                const isVitalText = selectedVitalsByText.some(text => 
                    obs.code?.text?.toLowerCase().includes(text.toLowerCase())
                );
                
                return isVitalCode || isVitalText;
            })
            .sort((a, b) => a.time - b.time);
        console.log("All vitals:", allVitals);
        updateDashboard();
        
    } catch (error) {
        console.error('Error loading patient vitals:', error);
        clearVitalsDisplay();
    }
}
function updateDashboard() {
    const attribute = d3.select("#attribute-select").node().value;
    const timeRange = d3.select("#time-range-select").node().value;
    const code = vitalCodes[attribute];
    let data = [];
    if (attribute === 'systolicBP') {
        data = allVitals.filter(d => d.display.toLowerCase().includes('systolic'));
        console.log("Systolic data:", data);
    } else if (attribute === 'diastolicBP') {
        data = allVitals.filter(d => d.display.toLowerCase().includes('diastolic'));
        console.log("Diastolic data:", data);
    } else {
        data = allVitals.filter(d => d.code === code);
        console.log("Other data:", data);
    }

    if (timeRange !== 'all' && data.length) {
        const latestDate = d3.max(data, d => d.time);
        const cutoff = new Date(latestDate);
        cutoff.setMonth(cutoff.getMonth() - monthRanges[timeRange]);
        data = data.filter(d => d.time >= cutoff);
    }

    const latest = data.length ? data[data.length - 1] : { value: null };
    drawVitalsGauge(latest.value, attribute);
    drawCards();
    drawLineChart(data, attribute);
}
function clearVitalsDisplay() {
    d3.select("#gauge").html("");
    d3.select("#bmi-card").html("<p>No vital data available</p>");
    d3.select("#weight-card").html("<p>No vital data available</p>");
    d3.select("#height-card").html("<p>No vital data available</p>");
    d3.select("#line-chart").html("<text x='50%' y='50%' text-anchor='middle'>No vital data available for this patient</text>");
}

function getValueStatus(value, attribute) {
    if (value === null) return 'normal';
    
    const normalRange = normalRanges[attribute];
    if (!normalRange) return 'normal';

    const warningThreshold = warningThresholds[attribute] || 0.2;
    const dangerLow = normalRange[0] - (normalRange[1] - normalRange[0]) * warningThreshold;
    const dangerHigh = normalRange[1] + (normalRange[1] - normalRange[0]) * warningThreshold;

    if (value < dangerLow || value > dangerHigh) return 'danger';
    if (value < normalRange[0] || value > normalRange[1]) return 'warning';
    return 'normal';
}
function drawVitalsGauge(value, attribute) {
    const svg = d3.select("#gauge")
        .html("")
        .attr("viewBox", `0 0 ${gaugeConfig.width} ${gaugeConfig.height}`);

    const normalRange = normalRanges[attribute] || [0, 100];
    
 
    let minValue = normalRange[0] * 0.8;          
    let maxValue = normalRange[1] * 1.25;         

    if (value !== null) {
        if (value < minValue) minValue = Math.floor(value * 0.8);
        if (value > maxValue) maxValue = Math.ceil(value * 1.1);
    }

    if (gaugeRanges && gaugeRanges[attribute]) {
        [minValue, maxValue] = gaugeRanges[attribute];
    }

    const scale = d3.scaleLinear()
        .domain([minValue, maxValue])
        .range([gaugeConfig.startAngle, gaugeConfig.endAngle])
        .nice();

    const [adjustedMin, adjustedMax] = scale.domain();   

    const zones = [
        { 
            min: adjustedMin,
            max: normalRange[0],
            status: 'warning'
        },
        { 
            min: normalRange[0],
            max: normalRange[1],
            status: 'normal'
        },
        { 
            min: normalRange[1],
            max: adjustedMax,
            status: 'danger'
        }
    ];

    const defs = svg.append("defs");
    const colors = {
        normal: "#31a354",
        warning: "#fdae6b",
        danger: "#e31a1c"
    };

    Object.entries(colors).forEach(([status, color]) => {
        const gradient = defs.append("linearGradient")
            .attr("id", `${status}-gradient`)
            .attr("x1", "0%").attr("y1", "0%")
            .attr("x2", "100%").attr("y2", "0%");
        gradient.append("stop").attr("offset", "0%").attr("stop-color", color);
        gradient.append("stop").attr("offset", "100%").attr("stop-color", color);
    });

    const arc = d3.arc()
        .innerRadius(gaugeConfig.innerRadius)
        .outerRadius(gaugeConfig.outerRadius);

    zones.forEach(zone => {
        svg.append("path")
            .attr("d", arc({
                startAngle: scale(zone.min),
                endAngle: scale(zone.max)
            }))
            .attr("transform", `translate(${gaugeConfig.centerX},${gaugeConfig.centerY})`)
            .attr("fill", `url(#${zone.status}-gradient)`);
    });

    if (value !== null) {
        let status = 'normal';
        if (value < normalRange[0]) status = 'warning';
        if (value > normalRange[1]) status = 'danger';

        svg.append("path")
            .attr("fill", colors[status])
            .attr("transform", `translate(${gaugeConfig.centerX},${gaugeConfig.centerY})`)
            .transition()
            .duration(1500)
            .attrTween("d", function() {
                const interpolate = d3.interpolate(gaugeConfig.startAngle, scale(value));
                return function(t) {
                    const angle = interpolate(t);
                    return d3.arc()
                        .innerRadius(0)
                        .outerRadius(gaugeConfig.needleRadius)
                        .startAngle(angle - 0.02)
                        .endAngle(angle + 0.02)();
                };
            });

        svg.append("text")
            .attr("x", gaugeConfig.centerX)
            .attr("y", gaugeConfig.centerY + 35)
            .attr("text-anchor", "middle")
            .attr("font-size", "22px")
            .attr("font-weight", "bold")
            .attr("fill", colors[status])
            .text(Math.round(value));
    }


    const labelPadding = 14;  
    const anglePad     = 0.02; 

    [
        { angle: gaugeConfig.startAngle + anglePad, txt: adjustedMin },
        { angle: gaugeConfig.endAngle   - anglePad, txt: adjustedMax }
    ].forEach(d => {
        svg.append("text")
           .attr("x", gaugeConfig.centerX + (gaugeConfig.outerRadius + labelPadding) * Math.cos(d.angle))
           .attr("y", gaugeConfig.centerY + (gaugeConfig.outerRadius + labelPadding) * Math.sin(d.angle) + 4)
           .attr("text-anchor", "middle")
           .attr("font-size", "14px")
           .attr("font-weight", "bold")
           .attr("fill", "#111")
           .attr("display", "none")
           .text(Math.round(d.txt));
    });

    svg.append("text")
        .attr("x", gaugeConfig.centerX)
        .attr("y", gaugeConfig.centerY - 20)
        .attr("text-anchor", "middle")
        .attr("font-size", "14px")
        .attr("fill", "#666")
        .text(`Normal: ${normalRange[0]}-${normalRange[1]}`);
}
function drawCards() {
    if (!d3.select(".vitals-card-heading").node()) {
        d3.select(".vitals-cards")
            .insert("div", ":first-child")
            .attr("class", "vitals-card-heading")
            .style("text-align", "center")
            .style("color", "#32127A")
            .style("font-size", "14px")
            .style("font-weight", "500")
            .style("margin-bottom", "8px")
            .text("Latest Recorded Values");
    }

    const bmi = allVitals
        .filter(d => d.code === vitalCodes.bmi)
        .sort((a, b) => b.time - a.time)[0]?.value || "N/A";
    
    const weight = allVitals
        .filter(d => d.code === vitalCodes.weight)
        .sort((a, b) => b.time - a.time)[0]?.value || "N/A";
    
    const height = allVitals
        .filter(d => d.code === vitalCodes.height)
        .sort((a, b) => b.time - a.time)[0]?.value || "N/A";
    
    d3.select("#bmi-card").html(`<h2>🧮 ${bmi !== "N/A" ? bmi.toFixed(1) : "N/A"}</h2><p>BMI</p>`);
    d3.select("#weight-card").html(`<h2>⚖️ ${weight !== "N/A" ? weight.toFixed(1) + " kg" : "N/A"}</h2><p>Weight</p>`);
    d3.select("#height-card").html(`<h2>📏 ${height !== "N/A" ? height.toFixed(1) + " cm" : "N/A"}</h2><p>Height</p>`);
}
function drawLineChart(data, attribute) {
    const svg = d3.select("#line-chart").html("").attr("viewBox", "0 0 1200 600");
    const margin = {top: 60, right: 40, bottom: 50, left: 60};
    const width = 1200 - margin.left - margin.right;
    const height = 600 - margin.top - margin.bottom;
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    if (!data.length) {
        g.append("text")
            .attr("x", width/2)
            .attr("y", height/2)
            .attr("text-anchor", "middle")
            .attr("fill", "#666")
            .text("No data for this selection");
        return;
    }

    const x = d3.scaleTime()
        .domain(d3.extent(data, d => d.time))
        .range([0, width])
        .nice();

    const minY = d3.min(data, d => d.value) * 0.9;
    const maxY = d3.max(data, d => d.value) * 1.1;
    const y = d3.scaleLinear()
        .domain([minY, maxY])
        .range([height, 0])
        .nice();

    const defs = svg.append("defs");
    const gradient = defs.append("linearGradient")
        .attr("id", "background-gradient-light")
        .attr("x1", "0%")
        .attr("y1", "0%")
        .attr("x2", "0%")
        .attr("y2", "100%");

    gradient.append("stop")
        .attr("offset", "0%")
        .attr("stop-color", "#f8c7d0"); 

    gradient.append("stop")
        .attr("offset", "100%")
        .attr("stop-color", "#b0d6d8");

    g.append("rect")
        .attr("width", width)
        .attr("height", height)
        .attr("fill", "url(#background-gradient-light)");

    const normalRange = normalRanges[attribute] || [0, 100];
    const lowLimit = normalRange[0];
    const highLimit = normalRange[1];

    g.append("rect")
        .attr("x", 0)
        .attr("y", 0)
        .attr("width", width)
        .attr("height", y(highLimit))
        .attr("fill", "#f8c7d0")
        .attr("opacity", 0.3);

    g.append("rect")
        .attr("x", 0)
        .attr("y", y(highLimit))
        .attr("width", width)
        .attr("height", y(lowLimit) - y(highLimit))
        .attr("fill", "#b0d6d8")
        .attr("opacity", 0.3);

    g.append("rect")
        .attr("x", 0)
        .attr("y", y(lowLimit))
        .attr("width", width)
        .attr("height", height - y(lowLimit))
        .attr("fill", "#e6e6e6")
        .attr("opacity", 0.3);

    g.append("g")
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(x).ticks(6))
        .call(g => g.selectAll("text")
            .style("font-size", "16px")
            .style("fill", "#32127a"))
        .call(g => g.selectAll("path")
            .style("stroke", "black"))
        .call(g => g.selectAll("line")
            .style("stroke", "black"));

    g.append("g")
        .call(d3.axisLeft(y).ticks(6))
        .call(g => g.selectAll("text")
            .style("font-size", "16px")
            .style("fill", "#32127a"))
        .call(g => g.selectAll("path")
            .style("stroke", "black"))
        .call(g => g.selectAll("line")
            .style("stroke", "black"));

    const line = d3.line()
        .x(d => x(d.time))
        .y(d => y(d.value))
        .curve(d3.curveMonotoneX);

    const path = g.append("path")
        .datum(data)
        .attr("fill", "none")
        .attr("stroke", "#008292")
        .attr("stroke-width", 3)
        .attr("d", line);

    const totalLength = path.node().getTotalLength();
    path
        .attr("stroke-dasharray", totalLength + " " + totalLength)
        .attr("stroke-dashoffset", totalLength)
        .transition()
        .duration(2000)
        .ease(d3.easeCubic)
        .attr("stroke-dashoffset", 0);

    g.selectAll(".point")
        .data(data)
        .enter()
        .append("circle")
        .attr("class", "point")
        .attr("cx", d => x(d.time))
        .attr("cy", d => y(d.value))
        .attr("r", 6)
        .attr("fill", "#008292")
        .on("mouseover", function(event, d) {
            d3.select(this).transition().attr("r", 8);
            d3.select("body").append("div")
                .attr("class", "tooltip")
                .html(`Date: ${d.time.toLocaleDateString()}<br>Value: ${d.value.toFixed(1)}`)
                .style("left", `${event.pageX + 10}px`)
                .style("top", `${event.pageY - 30}px`)
                .style("opacity", 0)
                .transition()
                .duration(300)
                .style("opacity", 1);
        })
        .on("mouseout", function() {
            d3.select(this).transition().attr("r", 6);
            d3.selectAll(".tooltip").remove();
        });

    const bisect = d3.bisector(d => d.time).left;
    const focus = g.append("g").style("display", "none");

    focus.append("circle").attr("r", 5).attr("fill", "#000000");

    svg.append("rect")
        .attr("transform", `translate(${margin.left},${margin.top})`)
        .attr("width", width)
        .attr("height", height)
        .style("fill", "none")
        .style("pointer-events", "all")
        .on("mouseover", () => focus.style("display", null))
        .on("mouseout", () => { focus.style("display", "none"); d3.selectAll(".tooltip").remove(); })
        .on("mousemove", (event) => {
            const x0 = x.invert(d3.pointer(event)[0]);
            const i = bisect(data, x0, 1);
            const d0 = data[i-1];
            const d1 = data[i];
            if (!d0 || !d1) return;
            const d = x0 - d0.time > d1.time - x0 ? d1 : d0;
            focus.attr("transform", `translate(${x(d.time)},${y(d.value)})`);
            d3.selectAll(".tooltip").remove();
            d3.select("body").append("div")
                .attr("class", "tooltip")
                .html(`Date: ${d.time.toLocaleDateString()}<br>Value: ${d.value.toFixed(1)}`)
                .style("left", `${event.pageX + 10}px`)
                .style("top", `${event.pageY - 30}px`)
                .style("opacity", 0)
                .transition()
                .duration(300)
                .style("opacity", 1);
        });

    const high = d3.max(data, d => d.value);
    const low = d3.min(data, d => d.value);

    svg.append("text")
        .attr("x", 600)
        .attr("y", 30)
        .attr("text-anchor", "middle")
        .attr("fill", "#32127A")
        .style("font-size", "18px")
        .attr("font-weight", "bold")
        .text(`${attribute.replace(/([A-Z])/g, ' $1').trim()} | HIGH: ${high.toFixed(1)} | LOW: ${low.toFixed(1)}`);
}
document.addEventListener('DOMContentLoaded', function() {
    initializeVitalsDashboard();
});

function onPatientChange() {
    if (selectedPatientFilePath) {
        loadVitalsForPatient(selectedPatientFilePath);
    }
}

