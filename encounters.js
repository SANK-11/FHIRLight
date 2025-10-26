let originalTimelineData = [];

let originalData = [];

const types = ["Encounter", "Diagnosis", "Test", "CarePlan", "Clinical Note", "Procedure"];
const colorInterpolator = d3.interpolate("#B34463", "#32127A");
const colorScale = d3.scaleOrdinal()
    .domain(types)
    .range(types.map((_, i) => colorInterpolator(i / (types.length - 1))));

let currentTooltip = null;

async function init() {
    try {
        const dropdown = document.getElementById('patient-dropdown');
        console.log("dropdown", dropdown);
        
        if (dropdown) {
            dropdown.addEventListener('change', function(event) {
                const filepath = event.target.value;
                if (filepath) {
                    fetchAndProcessData(filepath)
                        .then(data => {
                            originalTimelineData = data;
                            
                            populateYearRangeDropdown(data);
                            
                            renderGanttChart(filterDataByYearRange(data));
                        })
                        .catch(error => {
                            console.error('Error processing data:', error);
                            document.getElementById('error').style.display = 'block';
                            document.getElementById('error').textContent = 'Error loading data: ' + error.message;
                        });
                }
            });
            
            const defaultFilepath = dropdown.value;
            if (defaultFilepath) {
                fetchAndProcessData(defaultFilepath)
                    .then(data => {
                        originalTimelineData = data;
                        populateYearRangeDropdown(data);
                        renderGanttChart(filterDataByYearRange(data));
                    })
                    .catch(error => {
                        console.error('Error processing default data:', error);
                    });
            }
        } else {
            const defaultFilepath = 'event_aaron.json';
            
            document.getElementById('loading').style.display = 'flex';
            
            const data = await fetchAndProcessData(defaultFilepath);
            originalTimelineData = data;
            
            document.getElementById('loading').style.display = 'none';
            
            populateYearRangeDropdown(data);
            
            renderGanttChart(filterDataByYearRange(data));
        }
        
        const yearRangeDropdown = document.getElementById('year-range-dropdown');
        if (yearRangeDropdown) {
            yearRangeDropdown.addEventListener('change', function() {
                renderGanttChart(filterDataByYearRange(originalTimelineData));
            });
        }
        
    } catch (error) {
        console.error('Error initializing application:', error);
        document.getElementById('loading').style.display = 'none';
        document.getElementById('error').style.display = 'block';
        document.getElementById('error').textContent = 'Error loading data: ' + error.message;
    }
}

async function fetchAndProcessData(filepath) {
    try {
        const loadingElement = document.getElementById('loading');
        if (loadingElement) {
            loadingElement.style.display = 'flex';
        }
        
        if (!filepath) {
            filepath = 'event_aaron.json';
        }
        
        console.log(`Loading patient data from: ${filepath}`);
        const patient = await FHIRLightPatientLoader.loadPatient(filepath);
        let eventData = patient.getPatientEventHistory();
        
        originalData = eventData;
        
        const processedData = processEncounters(eventData);
        
        if (loadingElement) {
            loadingElement.style.display = 'none';
        }
        
        return processedData;
        
    } catch (error) {
        console.error('Error fetching data:', error);
        
        const loadingElement = document.getElementById('loading');
        if (loadingElement) {
            loadingElement.style.display = 'none';
        }
        
        const errorElement = document.getElementById('error');
        if (errorElement) {
            errorElement.style.display = 'block';
            errorElement.textContent = 'Error loading data: ' + error.message;
        }
        
        throw error;
    }
}

function processEncounters(jsonData) {
    const encounters = jsonData.filter(item => item.type === "Encounter");
    
    const encounterGroups = {};
    
    encounters.forEach(encounter => {
        encounterGroups[encounter.id] = {
            id: encounter.id,
            label: encounter.label,
            start: new Date(encounter.start),
            end: new Date(encounter.end),
            resourceType: encounter.resourceType,
            relatedItems: []
        };
    });
    
    jsonData.forEach(item => {
        if (item.type !== "Encounter" && item.metadata && item.metadata.encounterId) {
            const encounterId = item.metadata.encounterId;
            if (encounterGroups[encounterId]) {
                encounterGroups[encounterId].relatedItems.push({
                    id: item.id,
                    type: item.type,
                    label: item.label,
                    start: new Date(item.start),
                    end: item.end ? new Date(item.end) : null,
                    metadata: item.metadata
                });
                
                if (item.end) {
                    const itemEnd = new Date(item.end);
                    if (itemEnd > encounterGroups[encounterId].end) {
                        encounterGroups[encounterId].end = itemEnd;
                    }
                }
            }
        }
    });
    
    return Object.values(encounterGroups).sort((a, b) => a.start - b.start);
}

function renderGanttChart(data) {
    const minDate = d3.min(data, d => d.start);
    const maxDate = d3.max(data, d => d.end);
    d3.select("#timeline-container").selectAll("*").remove();
    d3.select("#year-header").selectAll("*").remove();
    
    const margin = { top: 10, right: 40, bottom: 50, left: 300 }; 
    const endDate = new Date(2025, 11, 31);
    const minYear = minDate.getFullYear();
    const maxYear = Math.min(maxDate.getFullYear(), 2025);
    
    const startDate = new Date(minYear, 0, 1);

    const totalDays = (endDate - startDate) / (1000 * 60 * 60 * 24);
    const pixelsPerDay = 0.5; 
    const width = totalDays * pixelsPerDay;

    
    const barHeight = 25;
    const height = Math.max(data.length * barHeight, 100) + margin.bottom;  
    
    const headerSvg = d3.select("#year-header")
        .append("svg")
        .attr("width", width + margin.left + margin.right + 100)  
        .attr("height", 50);

    const headerGroup = headerSvg.append("g")
        .attr("transform", `translate(${margin.left},30)`);
    
    const svg = d3.select("#timeline-container")
        .append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.bottom)
        .append("g")
        .attr("transform", `translate(${margin.left},0)`);

    const defs = svg.append("defs");
    const gradient = defs.append("linearGradient")
        .attr("id", "encounter-gradient")
        .attr("x1", "0%")
        .attr("y1", "0%")
        .attr("x2", "100%")
        .attr("y2", "0%");
    
    gradient.append("stop")
        .attr("offset", "0%")
        .attr("stop-color", "#008292");
    
    gradient.append("stop")
        .attr("offset", "100%")
        .attr("stop-color", "#32127A");


    
    if (!minDate || !maxDate) {
        console.warn("No data to display in the chart");
        
        svg.append("text")
            .attr("x", width / 2)
            .attr("y", height / 2)
            .attr("text-anchor", "middle")
            .style("font-size", "16px")
            .style("font-weight", "bold")
            .text("No data available for the selected patient");
            
        return;
    }
    

    
    const timeScale = d3.scaleTime()
        .domain([startDate, endDate])
        .range([0, width]);

    const xAxisYears = d3.axisTop(timeScale)
        .tickFormat(d3.timeFormat("%Y"))
        .ticks(d3.timeYear);

    headerGroup.append("g")
        .attr("class", "x-axis-years")
        .call(xAxisYears)
        .selectAll("text")
        .style("font-weight", "bold")
        .style("font-size", "12px");

    headerGroup.insert("rect", ":first-child")
        .attr("x", -margin.left)
        .attr("y", -30)
        .attr("width", width + margin.left + margin.right)
        .attr("height", 50)
        .attr("fill", "white");
    
    svg.append("g")
        .attr("class", "x-axis-bottom")
        .attr("transform", `translate(0,${height - margin.bottom + 30})`)
        .call(xAxisYears)
        .selectAll("text")
        .style("font-weight", "bold")
        .style("font-size", "12px");

    const addAgeLabels = (patientData) => {
        const firstEncounter = patientData.find(item => 
            item.type === "Encounter" && 
            item.metadata && 
            item.metadata.ageAtEvent !== undefined
        );
        
        if (firstEncounter) {
            const initialAge = firstEncounter.metadata.ageAtEvent;
            const startYear = new Date(firstEncounter.start).getFullYear();
            
            const yearTicks = d3.selectAll(".x-axis-years .tick");
            
            yearTicks.each(function(d, i) {
                if (i < yearTicks.size() - 1) {
                    const currentYear = d.getFullYear();
                    const age = initialAge + (currentYear - startYear);
                    
                    const currentTick = d3.select(this);
                    const nextTick = d3.select(yearTicks.nodes()[i + 1]);
                    
                    const currentX = parseFloat(currentTick.attr("transform").split(",")[0].split("(")[1]);
                    const nextX = parseFloat(nextTick.attr("transform").split(",")[0].split("(")[1]);
                    
                    const midX = currentX + (nextX - currentX) / 2;
                    
                    const yearLabelY = parseFloat(currentTick.select("text").attr("y"));
                    
                    headerGroup.append("text")
                        .attr("x", midX)
                        .attr("y", yearLabelY)
                        .attr("text-anchor", "middle")
                        .style("font-style", "italic")
                        .style("font-size", "10px")
                        .attr("class", "age-label")
                        .attr("data-year", currentYear)
                        .attr("id", `age-label-${currentYear}`)
                        .text(`Age ${age}`);
                }
            });
        }
    };
    
    if (originalData && originalData.length > 0) {
        addAgeLabels(originalData);
    }

    const yearActivity = {};
    const allYears = d3.range(minYear, maxYear + 1);
    
    allYears.forEach(year => {
        yearActivity[year] = 0;
    });
    
    data.forEach(encounter => {
        const startYear = encounter.start.getFullYear();
        const endYear = Math.min(encounter.end.getFullYear(), 2025);
        const yearSpan = endYear - startYear + 1;
        
        if (encounter.relatedItems && encounter.relatedItems.length > 0) {
            const itemsPerYear = encounter.relatedItems.length / yearSpan;
            
            for (let year = startYear; year <= endYear; year++) {
                yearActivity[year] += itemsPerYear;
            }
        }
    });
    
    const maxActivity = Math.max(...Object.values(yearActivity));
    
    const colorInterpolator = d3.interpolate("#32127A", "#B34463");
    
    const getActivityColor = (activity) => {
        const normalizedActivity = maxActivity > 0 ? activity / maxActivity : 0;
        return colorInterpolator(normalizedActivity);
    };
    
    const yScale = d3.scaleBand()
        .domain(data.map(d => d.id))
        .range([0, height - margin.top - margin.bottom])
        .padding(0.2);
    
    svg.append("g")
        .attr("class", "y-axis")
        .call(d3.axisLeft(yScale)
            .tickSize(0)  
            .tickFormat(""));

    svg.selectAll(".region-highlight")
        .data(data)
        .enter()
        .append("rect")
        .attr("class", "region-highlight")
        .attr("x", -margin.left + 30)
        .attr("y", d => yScale(d.id))
        .attr("width", width + margin.left - 30)
        .attr("height", yScale.bandwidth())
        .attr("fill", "none")
        .attr("pointer-events", "none");

    svg.selectAll(".encounter-label-bg")
        .data(data)
        .enter()
        .append("rect")
        .attr("class", "encounter-label-bg")
        .attr("x", -margin.left + 30) 
        .attr("y", d => yScale(d.id))
        .attr("width", margin.left - 40)  
        .attr("height", yScale.bandwidth())
        .attr("fill", d => {
            if (d.label.includes("Emergency room")) {
                return "#b3446c"; 
            }
            else if (d.label.includes("(disorder)")) {
                return "#32127a"; 
            
            } else {
                return "#009282"; 
            }
        })
        .attr("opacity", 0.2)
        .attr("rx", 3)
        .attr("ry", 3);

    svg.selectAll(".grid-line-horizontal")
        .data(yScale.domain())
        .enter()
        .append("line")
        .attr("class", "grid-line-horizontal")
        .attr("x1", -margin.left + 30)  
        .attr("y1", d => yScale(d) + yScale.bandwidth())
        .attr("x2", width)
        .attr("y2", d => yScale(d) + yScale.bandwidth())
        .attr("stroke", "#ccc")
        .attr("stroke-width", 1)
        .attr("stroke-dasharray", "3,3");

    svg.selectAll(".encounter-label")
        .data(data)
        .enter()
        .append("text")
        .attr("class", "encounter-label")
        .attr("x", -20)
        .attr("y", d => yScale(d.id) + yScale.bandwidth() / 2)
        .attr("text-anchor", "end")
        .attr("dominant-baseline", "middle")
        .style("font-size", "10px")
        .style("fill", "#333") 
        .style("font-weight", "500") 
        .style("cursor", "pointer")
        .text(d => {
            const new_value = d.label
                .replace(/Encounter for check up \(procedure\) - /g, "")
                .replace(/Encounter for problem \(procedure\) - /g, "")
                .replace(/Encounter for symptom \(procedure\) - /g, "")
                .replace(/Emergency room /g, "ER ")
                .replace(/ \(disorder\)/g, "")
                .replace(/ \(procedure\)/g, "");
                
            return new_value;
        })
        .on("mouseover", function(event, d) {
            d3.select(this)
                .style("fill", "#000")
                .style("font-weight", "bold");
            
            svg.selectAll(".grid-line-horizontal")
                .filter(line => line === d.id)
                .attr("stroke", "#000")
                .attr("stroke-width", 2);

            svg.selectAll(".region-highlight")
                .filter(region => region.id === d.id)
                .attr("fill", "rgba(0, 0, 0, 0.05)");
                
            const originalEncounter = originalData.find(item => item.id === d.id);
            
            const tooltipContent = `
                <div class="tooltip-header" style="max-width: 100%; word-wrap: break-word; width: auto;">${d.label}</div>
                <div class="tooltip-content">
                    ${originalEncounter && originalEncounter.metadata && originalEncounter.metadata.location ? 
                        `<div class="tooltip-item-result">
                            <span class="result-label">Location:</span>
                            <span class="result-value">${originalEncounter.metadata.location}</span>
                        </div>` : ''}
                    ${originalEncounter && originalEncounter.metadata && originalEncounter.metadata.provider ? 
                        `<div class="tooltip-item-result">
                            <span class="result-label">Provider:</span>
                            <span class="result-value">${originalEncounter.metadata.provider}</span>
                        </div>` : ''}
                </div>
            `;
            
            if (currentTooltip) {
                currentTooltip.remove();
                currentTooltip = null;
            }
            
            currentTooltip = d3.select("body").append("div")
                .attr("class", "tooltip")
                .style("position", "absolute")
                .style("background-color", "white")
                .style("padding", "0")
                .style("border", "1px solid #ccc")
                .style("border-radius", "5px")
                .style("pointer-events", "none")
                .style("opacity", 0)
                .style("z-index", 1000)
                .style("box-shadow", "0 2px 4px rgba(0,0,0,0.2)")
                .style("max-width", "300px")
                .style("font-family", "Arial, sans-serif")
                .style("font-size", "12px")
                .html(tooltipContent);
                
            const tooltipNode = currentTooltip.node();
            const tooltipRect = tooltipNode.getBoundingClientRect();
            const windowHeight = window.innerHeight;
            const tooltipHeight = tooltipRect.height;
            const cursorY = event.pageY;
            
            const spaceBelow = windowHeight - cursorY;
            const spaceAbove = cursorY;
            
            const leftPosition = event.pageX + 10;
            
            let topPosition;
            if (spaceBelow > tooltipHeight + 20) {
                topPosition = cursorY + 10;
            } else if (spaceAbove > tooltipHeight + 20) {
                topPosition = cursorY - tooltipHeight - 10;
            } else {
                topPosition = cursorY - tooltipHeight / 2;
            }
            
            const maxTop = windowHeight - tooltipHeight - 10;
            topPosition = Math.min(topPosition, maxTop);
            topPosition = Math.max(topPosition, 10);
            
            currentTooltip
                .style("left", leftPosition + "px")
                .style("top", topPosition + "px")
                .transition()
                .duration(200)
                .style("opacity", 1);
        })
        .on("mouseout", function() {
            d3.select(this)
                .style("fill", "#333")
                .style("font-weight", "500");
            
            svg.selectAll(".grid-line-horizontal")
                .filter(line => line === d3.select(this).datum().id)
                .attr("stroke", "#ccc")
                .attr("stroke-width", 1);

            svg.selectAll(".region-highlight")
                .filter(region => region.id === d3.select(this).datum().id)
                .attr("fill", "none");
                
            if (currentTooltip) {
                currentTooltip
                    .transition()
                    .duration(10)
                    .style("opacity", 0)
                    .remove();
                currentTooltip = null;
            }
        });

    svg.append("text")
        .attr("class", "y-axis-label")
        .attr("transform", "rotate(-90)")
        .attr("y", -margin.left + 15)
        .attr("x", -(height - margin.top - margin.bottom) / 2)
        .attr("text-anchor", "middle")
        .style("font-size", "14px")
        .style("font-weight", "bold")
        .text("Encounters");
    
    const years = d3.timeYear.range(startDate, d3.timeYear.offset(endDate, 1));
    
    const yearZones = [];
    for (let i = 0; i < years.length - 1; i++) {
        const year = years[i].getFullYear();
        yearZones.push({
            start: years[i],
            end: years[i+1],
            year: year,
            activity: yearActivity[year] || 0
        });
    }
    
    svg.selectAll(".year-zone")
        .data(yearZones)
        .enter()
        .append("rect")
        .attr("class", "year-zone")
        .attr("x", d => timeScale(d.start))
        .attr("y", 0)
        .attr("width", d => timeScale(d.end) - timeScale(d.start))
        .attr("height", height - margin.bottom)
        .attr("fill", d => getActivityColor(d.activity))
        .style("cursor", "pointer")
        .attr("opacity", 0.08)
        .on("mouseover", function(event, d) {
            const yearEncounters = data.filter(enc => 
                enc.start.getFullYear() === d.year || 
                enc.end.getFullYear() === d.year
            );
            
            d3.select(this)
                .attr("opacity", 0.2);
            
            svg.selectAll(".encounter-bar")
                .filter(enc => 
                    enc.start.getFullYear() === d.year ||
                    enc.end.getFullYear() === d.year
                )
                .attr("stroke-width", 2)
                .attr("fill", "#6495ED");
                
            d3.select(`#age-label-${d.year}`)
                .style("font-weight", "bold")
                .style("font-size", "14px")
                .style("fill", "#32127A");
            
            const yearTooltip = d3.select("body").append("div")
                .attr("class", "year-hover-tooltip")
                .style("position", "absolute")
                .style("background", "#fff")
                .style("padding", "6px 10px")
                .style("border", "1px solid #ccc")
                .style("border-radius", "4px")
                .style("font-size", "12px")
                .style("box-shadow", "0 2px 5px rgba(0,0,0,0.2)")
                .style("z-index", 1000)
                .style("pointer-events", "none")
                .style("opacity", 0)
                .text(`Year: ${d.year} | Activity: ${Math.round(d.activity)}`);

            yearTooltip.style("left", `${event.pageX + 10}px`)
                .style("top", `${event.pageY - 10}px`)
                .transition()
                .duration(150)
                .style("opacity", 1);
                })
                .on("mouseout", function(event, d) {
                    d3.selectAll(".year-hover-tooltip").remove();
            d3.select(this)
                .attr("opacity", 0.08);
            
            svg.selectAll(".encounter-bar")
                .attr("stroke-width", 1)
                .attr("fill", "url(#encounter-gradient)");
                
            d3.select(`#age-label-${d.year}`)
                .style("font-weight", "normal")
                .style("font-size", "10px")
                .style("fill", "#666");
        })
        .on("click", function(event, d) {
        });
svg.selectAll(".year-tooltip-zone")
    .data(yearZones)
    .enter()
    .append("rect")
    .attr("class", "year-tooltip-zone")
    .attr("x", d => timeScale(d.start))
    .attr("y", 0)
    .attr("width", d => timeScale(d.end) - timeScale(d.start))
    .attr("fill", "transparent")
    .on("mouseover", function(event, d) {
        const tooltip = d3.select("body").append("div")
            .attr("class", "year-hover-tooltip")
            .style("position", "absolute")
            .style("background", "#fff")
            .style("padding", "6px 10px")
            .style("border", "1px solid #ccc")
            .style("border-radius", "4px")
            .style("font-size", "12px")
            .style("box-shadow", "0 2px 5px rgba(0,0,0,0.2)")
            .style("z-index", 1000)
            .style("pointer-events", "none")
            .style("opacity", 0)
            .text(`Year: ${d.year} | Activity: ${Math.round(d.activity)}`);

        const [mouseX, mouseY] = d3.pointer(event);
        tooltip.style("left", `${event.pageX + 10}px`)
               .style("top", `${event.pageY - 10}px`)
               .transition()
               .duration(150)
               .style("opacity", 1);

        d3.select(this).attr("data-tooltip-id", "year-hover-tooltip");
    })
    .on("mouseout", function() {
        d3.selectAll(".year-hover-tooltip")
            .transition()
            .duration(100)
            .style("opacity", 0)
            .remove();
    });
    svg.selectAll(".grid-line-year")
        .data(years)
        .enter()
        .append("line")
        .attr("class", "grid-line-year")
        .attr("x1", d => timeScale(d))
        .attr("y1", 0)
        .attr("x2", d => timeScale(d))
        .attr("y2", height - margin.bottom)
        .attr("stroke", "#ddd")
        .attr("stroke-width", 1)
        .attr("stroke-dasharray", "none");  
    
    svg.selectAll(".year-separator")
        .data(years)
        .enter()
        .append("line")
        .attr("class", "year-separator")
        .attr("x1", d => timeScale(d))
        .attr("y1", 0)
        .attr("x2", d => timeScale(d))
        .attr("y2", height - margin.bottom)
        .attr("stroke", "#bbb")  
        .attr("stroke-width", 1.5) 
        .attr("stroke-dasharray", "none");
    
    
    function createMiniBarChart(typeGroups) {
        const margin = { top: 5, right: 10, bottom: 5, left: 100 };
        const width = 200 - margin.left - margin.right;
        const height = Object.keys(typeGroups).length * 20;

        const svg = d3.create("svg")
            .attr("width", width + margin.left + margin.right)
            .attr("height", height + margin.top + margin.bottom);

        const g = svg.append("g")
            .attr("transform", `translate(${margin.left},${margin.top})`);

        const types = Object.keys(typeGroups);
        const values = Object.values(typeGroups);
        const maxValue = d3.max(values);

        const y = d3.scaleBand()
            .domain(types)
            .range([0, height])
            .padding(0.1);

        const x = d3.scaleLinear()
            .domain([0, maxValue])
            .range([0, width]);

        g.selectAll("rect")
            .data(types)
            .join("rect")
            .attr("y", d => y(d))
            .attr("height", y.bandwidth())
            .attr("x", 0)
            .attr("width", d => x(typeGroups[d]))
            .attr("fill", d => colorScale(d))
            .attr("rx", 3)
            .attr("ry", 3);

        g.selectAll("text")
            .data(types)
            .join("text")
            .attr("y", d => y(d) + y.bandwidth() / 2)
            .attr("x", -5)
            .attr("text-anchor", "end")
            .attr("dominant-baseline", "middle")
            .attr("fill", "#666")
            .style("font-size", "11px")
            .text(d => `${d} (${typeGroups[d]})`);

        return svg.node().outerHTML;
    }

    function showTooltip(event, d) {
        const formatDate = (date) => {
            if (!date) return 'Unknown date';
            const options = { year: 'numeric', month: 'long', day: 'numeric' };
            return date.toLocaleDateString('en-US', options);
        };
        
        const durationInDays = Math.round((d.end - d.start) / (1000 * 60 * 60 * 24));
        
        const startDate = formatDate(d.start);
        const endDate = formatDate(d.end);
        
        let dateRangeDisplay;
        
        const startYear = d.start.getFullYear();
        const startMonth = d.start.getMonth();
        const startDay = d.start.getDate();
        
        const endYear = d.end.getFullYear();
        const endMonth = d.end.getMonth();
        const endDay = d.end.getDate();
        
        const isSameDay = startYear === endYear && startMonth === endMonth && startDay === endDay;
        
        if (isSameDay) {
            dateRangeDisplay = `
                <div class="tooltip-date-range">
                    <div class="date-single">
                        <span class="date-value">${startDate}</span>
                        <span class="date-connector">for 1 day</span>
                    </div>
                </div>
            `;
        } else {
            dateRangeDisplay = `
                <div class="tooltip-date-range">
                    <div class="date-range">
                        <span class="date-value">${startDate}</span>
                        <span class="date-connector">to</span>
                        <span class="date-value">${endDate}</span>
                    </div>
                    <div class="date-duration">
                        <span class="duration-value">${durationInDays} day${durationInDays !== 1 ? 's' : ''}</span>
                    </div>
                </div>
            `;
        }
        
        let tooltipContent = `
            <div class="tooltip-header" style="max-width: 100%; word-wrap: break-word; width: auto;">${d.label}</div>
            <div class="tooltip-content">
                ${dateRangeDisplay}
        `;
        
        let originalEncounter = null;
        if (originalData && originalData.length > 0) {
            originalEncounter = originalData.find(item => item.id === d.id);
        }
        
        if (originalEncounter && originalEncounter.metadata) {
            const metadata = originalEncounter.metadata;
            
            if (metadata.location) {
                tooltipContent += `
                    <div class="tooltip-item-result">
                        <span class="result-label">Location:</span>
                        <span class="result-value">${metadata.location}</span>
                    </div>
                `;
            }
            
            if (metadata.provider) {
                tooltipContent += `
                    <div class="tooltip-item-result">
                        <span class="result-label">Provider:</span>
                        <span class="result-value">${metadata.provider}</span>
                    </div>
                `;
            }
        }
        
        if (d.relatedItems && d.relatedItems.length > 0) {
            const typeGroups = {};
            d.relatedItems.forEach(item => {
                if (!typeGroups[item.type]) {
                    typeGroups[item.type] = 0;
                }
                typeGroups[item.type]++;
            });
            
            tooltipContent += `
                <div class="tooltip-section">
                    <div class="tooltip-section-title">Related Items</div>
                    <div class="tooltip-mini-chart">
                        ${createMiniBarChart(typeGroups)}
                    </div>
                </div>
            `;
            
            tooltipContent += `
                <div class="tooltip-section">
                    <div class="tooltip-section-title">Details</div>
                    <div class="tooltip-items-list">
            `;
            
            const itemsByType = {};
            d.relatedItems.forEach(item => {
                if (!itemsByType[item.type]) {
                    itemsByType[item.type] = [];
                }
                itemsByType[item.type].push(item);
            });
            
            Object.keys(itemsByType).forEach(type => {
                tooltipContent += `
                    <div class="tooltip-item-type">
                        <div class="tooltip-item-type-header" style="background-color: ${colorScale(type)}; color: white; padding: 3px 6px; border-radius: 3px; margin-bottom: 5px;">
                            ${type} (${itemsByType[type].length})
                        </div>
                        <div class="tooltip-item-list">
                `;
                
                itemsByType[type].forEach(item => {
                    const itemDate = formatDate(item.start);
                    
                    let resultDisplay = '';
                    if (item.metadata && item.metadata.result) {
                        resultDisplay = `
                            <div class="tooltip-item-result">
                                <span class="result-label">Result:</span>
                                <span class="result-value">${item.metadata.result}</span>
                            </div>
                        `;
                    }
                    
                    let clinicalNoteDisplay = '';
                    if (type === 'Clinical Note' && item.metadata) {
                        const author = item.metadata.author || 'Unknown';
                        let text = item.metadata.text || '';
                        
                        let parsedText = '';
                        if (typeof marked !== 'undefined') {
                            try {
                                marked.setOptions({
                                    breaks: true,  
                                    gfm: true,     
                                    headerIds: false,
                                    mangle: false,  
                                    sanitize: false
                                });
                                
                                parsedText = marked.parse(text);
                            } catch (e) {
                                console.error('Error parsing Markdown:', e);
                                parsedText = text.replace(/\n/g, '<br>'); 
                            }
                        } else {
                            console.warn('Marked library not available, using basic formatting');
                            parsedText = text.replace(/\n/g, '<br>'); 
                        }
                        
                        clinicalNoteDisplay = `
                            <div class="tooltip-clinical-note">
                                <div class="clinical-note-author">
                                    <span class="author-label">Author:</span>
                                    <span class="author-value">${author}</span>
                                </div>
                                <div class="clinical-note-text">
                                    <span class="text-label">Note:</span>
                                    <div class="text-value markdown-content">${parsedText}</div>
                                </div>
                            </div>
                        `;
                    }
                    
                    tooltipContent += `
                        <div class="tooltip-item" style="margin-bottom: 8px; padding-bottom: 8px; border-bottom: 1px solid #eee;">
                            <div class="tooltip-item-label" style="font-weight: bold;">${item.label}</div>
                            <div class="tooltip-item-date" style="font-style: italic; color: #666;">${itemDate}</div>
                            ${resultDisplay}
                            ${clinicalNoteDisplay}
                        </div>
                    `;
                });
                
                tooltipContent += `
                        </div>
                    </div>
                `;
            });
            
            tooltipContent += `
                    </div>
                </div>
            `;
        }
        
        tooltipContent += `</div>`;
        
        d3.selectAll('.encounter-tooltip').remove();
        
        const newTooltip = d3.select("body").append("div")
            .attr("class", "encounter-tooltip tooltip")
            .style("position", "absolute")
            .style("background-color", "white")
            .style("padding", "10px")
            .style("border", "1px solid #ccc")
            .style("border-radius", "5px")
            .style("pointer-events", "auto")
            .style("opacity", 0)
            .style("z-index", 1000)
            .style("box-shadow", "0 2px 8px rgba(0,0,0,0.2)")
            .style("max-width", "400px")
            .style("max-height", "80vh")
            .style("overflow-y", "auto")
            .style("font-family", "Arial, sans-serif")
            .style("font-size", "12px")
            .html(tooltipContent);
            
        const windowWidth = window.innerWidth;
        const windowHeight = window.innerHeight;
        
        let leftPosition = event.clientX + 5;
        let topPosition = event.clientY;   
        
        newTooltip.style("opacity", 0.01)
                  .style("visibility", "visible")
                  .style("display", "block")
                  .style("position", "fixed");
        
        const tooltipRect = newTooltip.node().getBoundingClientRect();
        const tooltipWidth = tooltipRect.width;
        const tooltipHeight = tooltipRect.height;
        
        if (leftPosition + tooltipWidth > windowWidth - 10) {
            leftPosition = event.clientX - tooltipWidth - 5;
            
            if (leftPosition < 10) {
                leftPosition = 10;
            }
        }
        
        topPosition = event.clientY - (tooltipHeight / 2);
        
        if (topPosition < 10) {
            topPosition = 10;
        } else if (topPosition + tooltipHeight > windowHeight - 10) {
            topPosition = windowHeight - tooltipHeight - 10;
        }
        
        newTooltip
            .style("left", leftPosition + "px")
            .style("top", topPosition + "px");
            
        const closeButton = newTooltip.append("div")
            .style("position", "absolute")
            .style("top", "5px")
            .style("right", "5px")
            .style("cursor", "pointer")
            .style("font-size", "16px")
            .style("color", "#999")
            .style("z-index", "1001")
            .style("width", "20px")
            .style("height", "20px")
            .style("text-align", "center")
            .style("line-height", "20px")
            .text("×")
            .on("click", function() {
                hideTooltip(newTooltip);
            });
            
        newTooltip.on("mouseleave", function() {
            setTimeout(() => {
                hideTooltip(newTooltip);
            }, 300);
        });
        
        newTooltip.transition()
            .duration(200)
            .style("opacity", 1);
            
        console.log("Tooltip created and positioned at", leftPosition, topPosition);
            
        return newTooltip;
    }

    function hideTooltip(tooltipElement) {
        if (tooltipElement) {
            tooltipElement
                .transition()
                .duration(200)
                .style("opacity", 0)
                .on("end", function() {
                    tooltipElement.remove();
                });
            return;
        }
        
        d3.selectAll('.encounter-tooltip')
            .transition()
            .duration(200)
            .style("opacity", 0)
            .on("end", function() {
                d3.selectAll('.encounter-tooltip').remove();
            });
    }

    svg.selectAll(".encounter-bar")
        .data(data)
        .enter()
        .append("rect")
        .attr("class", "encounter-bar")
        .attr("x", d => timeScale(d.start))
        .attr("y", d => yScale(d.id))
        .attr("width", d => Math.max(5, timeScale(d.end) - timeScale(d.start))) 
        .attr("height", yScale.bandwidth())
        .attr("fill", "url(#encounter-gradient)")
        .attr("stroke", "#666")
        .attr("stroke-width", 1)
        .attr("rx", 3)
        .attr("ry", 3)
        .style("cursor", "pointer")
        .on("mouseover", function(event, d) {
            this.parentNode.appendChild(this);
            
            const rect = d3.select(this);
            const originalX = parseFloat(rect.attr("x"));
            const originalY = parseFloat(rect.attr("y"));
            const originalWidth = parseFloat(rect.attr("width"));
            const originalHeight = parseFloat(rect.attr("height"));
            
            const centerX = originalX + originalWidth / 2;
            const centerY = originalY + originalHeight / 2;
            
            const scaleFactor = 1.05;
            const newWidth = originalWidth * scaleFactor;
            const newHeight = originalHeight * scaleFactor;
            
            const newX = centerX - newWidth / 2;
            const newY = centerY - newHeight / 2;
            
            rect
                .attr("x", newX)
                .attr("y", newY)
                .attr("width", newWidth)
                .attr("height", newHeight);
                
            rect.attr("stroke", "#000")
                .attr("stroke-width", 2);
                
            try {
                const currentTooltip = showTooltip(event, d);
                d3.select(this).property("_current_tooltip", currentTooltip);
            } catch (error) {
                console.error("Error showing tooltip:", error);
            }
        })
        .on("mouseout", function() {
            const rect = d3.select(this);
            
            const d = rect.datum();
            const originalX = timeScale(d.start);
            const originalY = yScale(d.id);
            const originalWidth = Math.max(5, timeScale(d.end) - timeScale(d.start));
            const originalHeight = yScale.bandwidth();
            
            rect
                .attr("x", originalX)
                .attr("y", originalY)
                .attr("width", originalWidth)
                .attr("height", originalHeight);
                if (currentTooltip) {
                    currentTooltip
                        .transition()
                        .duration(10)
                        .style("opacity", 0)
                        .remove();
                    currentTooltip = null;
                }
        })
        .on("click", function(event, d) {
            console.log("Encounter clicked:", d.id);
            if (window.renderEncounterDetails && typeof window.renderEncounterDetails === 'function') {
              window.renderEncounterDetails(d.id, originalData);
            } else {
              console.error("renderEncounterDetails is not defined");
            }
        });
    

    headerSvg.append("text")
        .attr("class", "chart-title")
        .attr("x", width / 2)
        .attr("y", -10)
        .attr("text-anchor", "middle")
        .text(`Patient Encounters Timeline (${minYear}-${maxYear})`);
        
    let resizeTimeout;
    window.addEventListener('resize', function() {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(function() {
            renderGanttChart(data);
        }, 250);
    });
}

function filterDataByYearRange(data) {
    const yearRange = document.getElementById('year-range-dropdown').value;
    if (yearRange === 'all') {
        return data;
    }

    const years = parseInt(yearRange);
    const latestDate = d3.max(data, d => d.end);
    
    if (!latestDate) {
        return data;
    }
    
    const cutoffDate = new Date(latestDate);
    cutoffDate.setFullYear(latestDate.getFullYear() - years);
    cutoffDate.setMonth(latestDate.getMonth());
    cutoffDate.setDate(latestDate.getDate());

    return data.filter(d => {

        return d.end >= cutoffDate || d.start >= cutoffDate || 
               (d.start <= cutoffDate && d.end >= cutoffDate);
    });
}

function populateYearRangeDropdown(data) {
    const dropdown = document.getElementById('year-range-dropdown');
    if (!dropdown) {
        console.warn("Year range dropdown not found");
        return;
    }
    
    if (!data || data.length === 0) {
        console.warn("No data available for populating year range dropdown");
        return;
    }
    
    const minDate = d3.min(data, d => d.start);
    const maxDate = d3.max(data, d => d.end);
    
    if (!minDate || !maxDate) {
        console.warn("No valid date range found in data");
        return;
    }
    
    const totalYears = maxDate.getFullYear() - minDate.getFullYear() + 1;

    while (dropdown.options.length > 4) {
        dropdown.remove(4);
    }

    if (totalYears > 10) {
        const customRanges = [15, 20];
        customRanges.forEach(range => {
            if (range < totalYears) {
                const option = document.createElement('option');
                option.value = range;
                option.text = `Last ${range} Years`;
                dropdown.appendChild(option);
            }
        });
    }
}

document.addEventListener('DOMContentLoaded', init);