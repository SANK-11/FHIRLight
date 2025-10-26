let perEncounterOriginalTimelineData = [];
let perEncounterData = null;

const perEncounterTypes = ["Diagnosis", "Test", "CarePlan", "Clinical Note", "Procedure", "Immunization"];
const perEncounterColorInterpolator = d3.interpolate("#B34463", "#32127A");
const perEncounterColorScale = d3.scaleOrdinal()
  .domain(perEncounterTypes)
  .range(perEncounterTypes.map((_, i) => perEncounterColorInterpolator(i / (perEncounterTypes.length - 1))));

const perEncounterTooltip = d3.select("body")
  .append("div")
  .attr("class", "per-encounter-tooltip")
  .style("max-height", "400px")
  .style("overflow-y", "auto");

function formatTooltipContent(event) {
  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    
    const options = { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: userTimezone
    };
    
    return date.toLocaleString('en-US', options);
  };

  let content = `
    <div class="tooltip-header">
      ${event.type}${event.isMerged ? ` (${event.mergedCount})` : ''}
    </div>
    <div class="tooltip-content">
      <div class="tooltip-date-range">
        <div class="date-single">
          <span class="date-label">Date & Time:</span>
          <span class="date-value">${formatDate(event.start)}</span>
        </div>
      </div>`;

  content += formatTypeSpecificSections(event, perEncounterColorScale);

  if (event.isMerged && event.mergedEvents) {
    const allSameDay = event.mergedEvents.every(e => {
      const date1 = new Date(e.start);
      const date2 = new Date(event.mergedEvents[0].start);
      return date1.toDateString() === date2.toDateString();
    });

    content += `
      <div class="tooltip-section">
        <div style="max-height: 300px; overflow-y: auto; margin-top: 10px; border: 1px solid #eee; border-radius: 4px;">`;
    
    event.mergedEvents.forEach((subEvent, index) => {
      const bracketMatch = subEvent.label.match(/\((.*?)\)/);
      const mainLabel = bracketMatch ? subEvent.label.split('(')[0].trim() : subEvent.label;
      const bracketText = bracketMatch ? bracketMatch[1] : '';
      
      content += `
        <div class="tooltip-item">
          <div class="tooltip-item-label">
            ${index + 1}. ${mainLabel}
            ${subEvent.type === "Clinical Note" && subEvent.metadata?.author ? 
              ` [${subEvent.metadata.author}]` : ''}
          </div>
          ${!allSameDay ? `
            <div class="tooltip-item-date">
              ${formatDate(subEvent.start)}
              ${bracketText ? `<span style="font-style: italic; color: #666; margin-left: 8px;">(${bracketText})</span>` : ''}
            </div>
          ` : ''}`;
      
      content += formatTypeSpecificSections(subEvent, perEncounterColorScale);
      
      content += `</div>`;
    });
    
    content += `</div></div>`;
  }

  content += `</div>`;
  return content;
}

function formatTypeSpecificSections(event, perEncounterColorScale) {
  let content = '';
  
  switch(event.type) {
    case "Clinical Note":
      if (event.metadata?.text) {
        try {
          const htmlContent = marked.parse(event.metadata.text);
          content += `
            <div class="tooltip-section">
              <div class="tooltip-section-title" style="background: linear-gradient(135deg, ${perEncounterColorScale(event.type)}, #32127A); color: white;">
                Note Content
              </div>
              <div class="markdown-content">
                ${htmlContent}
              </div>
            </div>`;
        } catch (error) {
          console.error('Error parsing markdown:', error);
          content += `
            <div class="tooltip-section">
              <div class="tooltip-section-title" style="background: linear-gradient(135deg, ${perEncounterColorScale(event.type)}, #32127A); color: white;">
                Note Content
              </div>
              <div class="markdown-content">
                ${event.metadata.text}
              </div>
            </div>`;
        }
      }
      break;
      
    case "Procedure":
      if (event.metadata?.result) {
        content += `
          <div class="tooltip-section">
            <div class="tooltip-section-title" style="background: linear-gradient(135deg, ${perEncounterColorScale(event.type)}, #32127A); color: white;">
              Result
            </div>
            <div class="tooltip-item-result">
              ${event.metadata.result}
            </div>
          </div>`;
      }
      break;
      
    case "CarePlan":
      if (event.metadata?.status) {
        content += `
          <div class="tooltip-section">
            <div class="tooltip-section-title" style="background: linear-gradient(135deg, ${perEncounterColorScale(event.type)}, #32127A); color: white;">
              Status
            </div>
            <div class="tooltip-item-result">
              ${event.metadata.status}
            </div>
          </div>`;
      }
      break;
      
    case "Test":
      if (event.metadata?.result) {
        content += `
          <div class="tooltip-section">
            <div class="tooltip-item-result">
              <span class="result-value">${event.metadata.result}</span>
            </div>
          </div>`;
      } else {
        content += `
          <div class="tooltip-section">
            <div class="tooltip-item-result">
              <span class="result-value">${event.label}</span>
            </div>
          </div>`;
      }
      break;
      
    case "Diagnosis":
      if (event.metadata?.code) {
        content += `
          <div class="tooltip-section">
            <div class="tooltip-section-title" style="background: linear-gradient(135deg, ${perEncounterColorScale(event.type)}, #32127A); color: white;">
              Code
            </div>
            <div class="tooltip-item-result">
              ${event.metadata.code}
            </div>
          </div>`;
      }
      if (event.metadata?.status) {
        content += `
          <div class="tooltip-section">
            <div class="tooltip-section-title" style="background: linear-gradient(135deg, ${perEncounterColorScale(event.type)}, #32127A); color: white;">
              Status
            </div>
            <div class="tooltip-item-result">
              ${event.metadata.status}
            </div>
          </div>`;
      }
      break;
      
    case "Immunization":
      if (event.metadata?.vaccineCode) {
        content += `
          <div class="tooltip-section">
            <div class="tooltip-section-title" style="background: linear-gradient(135deg, ${perEncounterColorScale(event.type)}, #32127A); color: white;">
              Vaccine
            </div>
            <div class="tooltip-item-result">
              ${event.metadata.vaccineCode}
            </div>
          </div>`;
      }
      break;
  }
  
  return content;
}

function processEventsForOverlap(parsedData, xScale, yPositions) {
  const eventsByType = d3.group(parsedData, d => d.type);
  
  perEncounterTypes.forEach(type => {
    const typeEvents = eventsByType.get(type) || [];
    
    if (typeEvents.length <= 1) return; 
    
    typeEvents.sort((a, b) => a.parsedStart - b.parsedStart);
    
    const eventsByDay = {};
    
    typeEvents.forEach(event => {
      const dateKey = event.parsedStart.toISOString().split('T')[0];
      
      if (!eventsByDay[dateKey]) {
        eventsByDay[dateKey] = [];
      }
      
      eventsByDay[dateKey].push(event);
    });
    
    Object.keys(eventsByDay).forEach(dateKey => {
      const dayEvents = eventsByDay[dateKey];
      
      if (dayEvents.length === 1) {
        const event = dayEvents[0];
        assignLane(event, type, yPositions);
        return;
      }
      
      const firstEvent = dayEvents[0];
      
      const mergedEvent = {
        ...firstEvent,
        isMerged: true,
        mergedCount: dayEvents.length,
        mergedEvents: dayEvents,
        label: `${dayEvents.length} ${type} events`
      };
      
      assignLane(mergedEvent, type, yPositions);
      
      const index = parsedData.findIndex(e => e === firstEvent);
      if (index !== -1) {
        parsedData[index] = mergedEvent;
      }
      
      for (let i = 1; i < dayEvents.length; i++) {
        const eventToRemove = dayEvents[i];
        const removeIndex = parsedData.findIndex(e => e === eventToRemove);
        if (removeIndex !== -1) {
          parsedData.splice(removeIndex, 1);
        }
      }
    });
  });
  
  perEncounterTypes.forEach(type => {
    const typeEvents = parsedData.filter(e => e.type === type);
    
    if (typeEvents.length <= 1) return; 
    
    typeEvents.sort((a, b) => a.parsedStart - b.parsedStart);
    
    const assignedEvents = new Set();
    
    typeEvents.forEach((event, index) => {
      if (assignedEvents.has(event)) return;
      
      assignLane(event, type, yPositions, 0);
      assignedEvents.add(event);
      
      for (let j = index + 1; j < typeEvents.length; j++) {
        const nextEvent = typeEvents[j];
        if (assignedEvents.has(nextEvent)) continue; 
        
        const currentEnd = event.parsedEnd || event.parsedStart;
        const nextStart = nextEvent.parsedStart;
        
        if (nextStart < currentEnd) {
          let lane = 1;
          let laneAssigned = false;
          
          while (lane < 3 && !laneAssigned) {
            let laneAvailable = true;
            
            for (const assignedEvent of assignedEvents) {
              if (assignedEvent.lane === lane) {
                const assignedEnd = assignedEvent.parsedEnd || assignedEvent.parsedStart;
                if (nextStart < assignedEnd && currentEnd > assignedEvent.parsedStart) {
                  laneAvailable = false;
                  break;
                }
              }
            }
            
            if (laneAvailable) {
              assignLane(nextEvent, type, yPositions, lane);
              laneAssigned = true;
            } else {
              lane++;
            }
          }
          
          if (!laneAssigned) {
            assignLane(nextEvent, type, yPositions, lane % 3);
          }
          
          assignedEvents.add(nextEvent);
        }
      }
    });
  });
  
  return parsedData;
}

function assignLane(event, type, yPositions, lane = 1) {
  if (!yPositions[type]) {
    console.warn(`Type "${type}" not found in yPositions during lane assignment`);
    return;
  }
  
  const maxLanes = 3;
  const laneToUse = lane !== undefined ? lane : 1; 
  event.lane = laneToUse;
  event.laneHeight = yPositions[type].height / maxLanes;
  event.laneY = yPositions[type].y + laneToUse * event.laneHeight;
}

function createEncounterTimeline(encounterEvents) {
  d3.select("#encounter-timeline-container").selectAll("*").remove();

  const encounterEvent = encounterEvents.find(e => e.type === "Encounter");
  
  if (!encounterEvent) {
    d3.select("#encounter-info").html('<p>No encounter data found.</p>');
    return;
  }
  
  const container = d3.select("#encounter-timeline-container");
  const containerElement = container.node();
  
  if (containerElement.style.display === "none") {
    containerElement.style.display = "block";
  }

  setTimeout(() => {
    const containerWidth = containerElement.getBoundingClientRect().width;
    const margin = { top: 50, right: 50, bottom: 80, left: 100 };
    const width = Math.max(0, containerWidth - margin.left - margin.right); 

    const encounterInfo = d3.select("#encounter-info");
    
    const eventTypeCounts = {};
    encounterEvents.forEach(event => {
      if (event.type !== "Encounter") {
        eventTypeCounts[event.type] = (eventTypeCounts[event.type] || 0) + 1;
      }
    });
    
    const sortedEventTypes = Object.entries(eventTypeCounts)
      .sort(([,a], [,b]) => b - a);
    
    const eventBreakdownHtml = sortedEventTypes
      .map(([type, count]) => {
        const percentage = (count / (encounterEvents.length - 1)) * 100;
        return `
          <div class="event-type-item">
            <div class="event-type-label">${type}</div>
            <div class="event-type-count">${count}</div>
            <div class="event-type-bar">
              <div class="event-type-bar-fill" style="width: ${percentage}%"></div>
            </div>
          </div>
        `;
      })
      .join('');
    
    encounterInfo.html(`
      <div class="per-encounter-header">
        <h3 class="encounter-title">${encounterEvent.label}</h3>
        <span class="per-encounter-id" style="display: inline-block;">ID: ${encounterEvent.id}</span>

      </div>
      <div class="encounter-details">
        <div class="detail-group">
          <div class="detail-label">Location</div>
          <div class="detail-value">${encounterEvent.metadata?.location || 'N/A'}</div>
        </div>
        <div class="detail-group">
          <div class="detail-label">Provider</div>
          <div class="detail-value">${encounterEvent.metadata?.provider || 'N/A'}</div>
        </div>
        <div class="detail-group">
          <div class="detail-value highlight">${encounterEvent.metadata?.ageAtEvent || 'N/A'}</div>
          <div class="detail-label">Age at Event</div>
        </div>
        <div class="detail-group">
          <div class="detail-value highlight">${encounterEvents.length - 1}</div>
          <div class="detail-label">Total Related Events</div>
        </div>
        <div class="detail-group">
          <div class="detail-label">Event Breakdown</div>
          <div class="event-breakdown">
            ${eventBreakdownHtml}
          </div>
        </div>
      </div>
    `);

    const relatedEvents = encounterEvents.filter(e => e.type !== "Encounter");

    const presentTypes = [...new Set(relatedEvents.map(e => e.type))];
    
    const eventsByType = d3.group(relatedEvents, d => d.type);
    const typeCounts = {};
    
    presentTypes.forEach(type => {
      typeCounts[type] = 0;
    });
    
    presentTypes.forEach(type => {
      typeCounts[type] = (eventsByType.get(type) || []).length;
    });
    
    const typeHeight = 80; 
    const typePadding = 20;
    
    const totalHeight = (typeHeight * presentTypes.length) + ((presentTypes.length - 1) * typePadding);
    
    const height = totalHeight;

    const svg = container
      .append("svg")
      .attr("width", "100%")
      .attr("height", height + margin.top + margin.bottom)
      .attr("viewBox", `0 0 ${containerWidth} ${height + margin.top + margin.bottom}`)
      .attr("preserveAspectRatio", "xMidYMid meet")
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const parseDate = d3.timeParse("%Y-%m-%dT%H:%M:%S.%LZ");
    const parsedData = relatedEvents.map(d => ({
      ...d,
      parsedStart: parseDate(d.start),
      parsedEnd: d.end ? parseDate(d.end) : null
    }));

    if (parsedData.length === 0) {
      svg.append("text")
        .attr("x", width / 2)
        .attr("y", height / 2)
        .attr("text-anchor", "middle")
        .style("font-size", "14px")
        .style("fill", "#666")
        .text("No related events found for this encounter");
      return;
    }

    const earliestDate = d3.min(parsedData, d => d.parsedStart);
    const latestDate = d3.max(parsedData, d => d.parsedEnd || d.parsedStart);
    
    const domainEnd = new Date(latestDate);
    domainEnd.setDate(domainEnd.getDate() + 1);
    
    const initialXScale = d3.scaleTime()
      .domain([earliestDate, domainEnd])
      .range([0, width]);
    
    const pixelPadding = 50;
    
    const timePerPixel = (domainEnd - earliestDate) / width;
    const timePadding = pixelPadding * timePerPixel;
    
    const domainStart = new Date(earliestDate.getTime() - timePadding);
    const paddedDomainEnd = new Date(domainEnd.getTime() + timePadding);
    
    const xScale = d3.scaleTime()
      .domain([domainStart, paddedDomainEnd])
      .range([0, width])
      .nice();

    parsedData.forEach(event => {
      if (!event.parsedEnd || 
          (event.parsedStart.getFullYear() === event.parsedEnd.getFullYear() &&
           event.parsedStart.getMonth() === event.parsedEnd.getMonth() &&
           event.parsedStart.getDate() === event.parsedEnd.getDate())) {
        const nextDay = new Date(event.parsedStart);
        nextDay.setDate(nextDay.getDate() + 1);
        nextDay.setHours(0, 0, 0, 0);
        event.parsedEnd = nextDay;
      }
    });

    let currentY = 0;
    const yPositions = {};
    
    presentTypes.forEach(type => {
      yPositions[type] = {
        y: currentY,
        height: typeHeight
      };
      currentY += typeHeight + typePadding;
    });

    const processedData = processEventsForOverlap(parsedData, xScale, yPositions);

    svg.selectAll("rect.type-background")
      .data(presentTypes)
      .enter()
      .append("rect")
      .attr("class", "type-background")
      .attr("x", 0)
      .attr("y", d => yPositions[d].y)
      .attr("width", width)
      .attr("height", d => yPositions[d].height)
      .style("fill", d => perEncounterColorScale(d))
      .style("fill-opacity", 0.1)
      .style("stroke", d => perEncounterColorScale(d))
      .style("stroke-opacity", 0.3)
      .style("stroke-width", 1);

    svg.selectAll("line.grid-line")
      .data(presentTypes)
      .enter()
      .append("line")
      .attr("class", "grid-line")
      .attr("x1", 0)
      .attr("x2", width)
      .attr("y1", d => yPositions[d].y + yPositions[d].height)
      .attr("y2", d => yPositions[d].y + yPositions[d].height)
      .style("stroke", "#ddd")
      .style("stroke-width", 1)
      .style("stroke-dasharray", "2,2");

    const gridLines = svg.append("g")
      .attr("class", "grid")
      .style("pointer-events", "none");

    gridLines.selectAll("line")
      .data(xScale.ticks(10))
      .enter()
      .append("line")
      .attr("x1", d => xScale(d))
      .attr("x2", d => xScale(d))
      .attr("y1", 0)
      .attr("y2", height)
      .style("stroke", "#666")
      .style("stroke-width", 1)
      .style("stroke-opacity", 0.3)
      .style("stroke-dasharray", "3,3");

    const xAxis = svg.append("g")
      .attr("class", "x-axis")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale)
        .tickValues(xScale.ticks(10))
        .tickFormat(d3.timeFormat("%b %d, %Y")))
      .selectAll("text")
      .style("text-anchor", "end")
      .attr("dx", "-.8em")
      .attr("dy", ".15em")
      .attr("transform", "rotate(-45)")
      .style("font-size", "13px")
      .style("fill", "#666");

    const tickDates = xScale.ticks(10);
    let prevDay = null;
    
    const tickFormatter = (d, i) => {
      const currDay = d.toDateString();
const formatTime = d3.timeFormat("%H:%M");
      const formatDate = d3.timeFormat("%b %d");
    
      if (prevDay === currDay) {
        return formatTime(d);
      } else {
        prevDay = currDay;
        return formatDate(d);
      }
    };
    
    svg.append("g")
      .attr("class", "x-axis-top")
      .attr("transform", `translate(0,0)`)
      .call(d3.axisTop(xScale)
        .tickValues(tickDates)
        .tickFormat(tickFormatter))
      .selectAll("text")
      .attr("dx", "0.5em")
      .attr("dy", "-0.4em")
      .attr("transform", "rotate(-45)")
      .style("text-anchor", "start")
      .style("font-size", "13px")
      .style("fill", "#666");

    xAxis.selectAll(".grid-line").remove();

    svg.append("g")
      .attr("class", "y-axis")
      .selectAll("text.type-label")
      .data(presentTypes)
      .enter()
      .append("text")
      .attr("class", "type-label")
      .attr("x", -10)
      .attr("y", d => {
        const pos = yPositions[d];
        return pos.y + pos.height / 2;
      })
      .attr("text-anchor", "end")
      .attr("dominant-baseline", "middle")
      .style("font-size", "13px")
      .text(d => d);

    const eventsByTypeForLanes = {};
    presentTypes.forEach(type => {
      eventsByTypeForLanes[type] = [];
    });
    
    processedData.forEach(event => {
      if (eventsByTypeForLanes[event.type]) {
        eventsByTypeForLanes[event.type].push(event);
      }
    });
    
    presentTypes.forEach(type => {
      const typeEvents = eventsByTypeForLanes[type];
      if (typeEvents.length <= 1) return;
      
      typeEvents.sort((a, b) => a.parsedStart - b.parsedStart);
      
      const lanes = [[], [], []];
      
      typeEvents.forEach(event => {
        let assignedLane = -1;
        
        for (let i = 0; i < lanes.length; i++) {
          let canAssignToLane = true;
          
          for (const laneEvent of lanes[i]) {
            const laneEventEnd = laneEvent.parsedEnd || laneEvent.parsedStart;
            if (event.parsedStart < laneEventEnd && 
                (event.parsedEnd || event.parsedStart) > laneEvent.parsedStart) {
              canAssignToLane = false;
              break;
            }
          }
          
          if (canAssignToLane) {
            assignedLane = i;
            break;
          }
        }
        
        if (assignedLane === -1) {
          assignedLane = 0;
        }
        
        lanes[assignedLane].push(event);
        
        const pos = yPositions[type];
        const laneHeight = pos.height / 3;
        event.lane = assignedLane;
        event.laneHeight = laneHeight;
        event.laneY = pos.y + (assignedLane * laneHeight);
      });
    });

    const eventGroups = svg.selectAll("g.event-group")
      .data(processedData)
      .enter()
      .append("g")
      .attr("class", "event-group")
      .style("cursor", "pointer");

    const squareSize = 24;
    
    eventGroups.append("rect")
      .attr("class", "event")
      .attr("x", d => {
        if (d.type === "Test" || d.type === "Procedure") {
          return xScale(d.parsedStart) - squareSize/2;
        }
        return xScale(d.parsedStart);
      })
      .attr("y", d => {
        if (d.hasOwnProperty('lane')) {
          return d.laneY + (d.laneHeight - squareSize)/2;
        }
        const pos = yPositions[d.type];
        return pos.y + (pos.height - squareSize)/2;
      })
      .attr("width", d => {
        if (d.type === "Test" || d.type === "Procedure") {
          return squareSize;
        }
        return d.parsedEnd ? Math.max(xScale(d.parsedEnd) - xScale(d.parsedStart), 12) : squareSize;
      })
      .attr("height", squareSize)
      .attr("fill", d => perEncounterColorScale(d.type))
      .attr("rx", 6)
      .attr("ry", 6)
      .attr("stroke", d => perEncounterColorScale(d.type))
      .attr("stroke-width", d => d.isMerged ? 2 : 1)
      .style("filter", "drop-shadow(0px 2px 2px rgba(0,0,0,0.2))");
      
    eventGroups.append("rect")
      .attr("class", "hit-area")
      .attr("x", d => {
        if (d.type === "Test" || d.type === "Procedure") {
          return xScale(d.parsedStart) - squareSize/2 - 8;
        }
        return xScale(d.parsedStart) - 8;
      })
      .attr("y", d => {
        if (d.hasOwnProperty('lane')) {
          return d.laneY;
        }
        const pos = yPositions[d.type];
        return pos.y + (pos.height - squareSize)/2 - 8;
      })
      .attr("width", d => {
        if (d.type === "Test" || d.type === "Procedure") {
          return squareSize + 16;
        }
        const baseWidth = d.parsedEnd ? Math.max(xScale(d.parsedEnd) - xScale(d.parsedStart), 12) : squareSize;
        return baseWidth + 16;
      })
      .attr("height", d => d.laneHeight || squareSize + 16)
      .attr("fill", "transparent")
      .attr("pointer-events", "all");

    eventGroups.append("text")
      .attr("class", "event-label")
      .attr("x", d => {
        if (d.type === "Test" || d.type === "Procedure") {
          return xScale(d.parsedStart);
        }
        const eventWidth = d.parsedEnd ? Math.max(xScale(d.parsedEnd) - xScale(d.parsedStart), 12) : squareSize;
        return xScale(d.parsedStart) + (eventWidth / 2);
      })
      .attr("y", d => {
        if (d.hasOwnProperty('lane')) {
          return d.laneY + (d.laneHeight / 2);
        }
        const pos = yPositions[d.type];
        return pos.y + (pos.height / 2);
      })
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "middle")
      .attr("pointer-events", "none")
      .style("font-size", "10px")
      .style("fill", "white")
      .style("font-weight", "bold")
      .style("display", d => {
        if (d.type === "Clinical Note" || d.type === "Test" || d.type === "Diagnosis") {
          return "none";
        }
        if (d.type === "Procedure") {
          return d.isMerged ? "block" : "none";
        }
        if (d.isMerged) return "block";
        const eventWidth = d.parsedEnd ? xScale(d.parsedEnd) - xScale(d.parsedStart) : 0;
        return eventWidth > 60 ? "block" : "none";
      })
      .text(d => {
        if (d.isMerged) {
          return d.mergedCount > 1 ? `${d.mergedCount}` : d.label;
        }
        if (d.label.length > 12) {
          return d.label.substring(0, 10) + "...";
        }
        return d.label;
      });

    eventGroups
      .on("mouseover", function(event, d) {
        d3.select(this).select("rect.event")
          .transition()
          .duration(200)
          .attr("stroke-width", 2)
          .style("filter", "drop-shadow(0px 4px 4px rgba(0,0,0,0.3))")
          .style("opacity", 1);

        this.parentNode.appendChild(this);

        let left = event.pageX + 10;
        let top = event.pageY - 28;
        
        if (left + 500 > window.innerWidth) {
          left = event.pageX - 510;
        }
        if (top + 400 > window.innerHeight) {
          top = window.innerHeight - 410;
        }

        perEncounterTooltip.html(formatTooltipContent(d))
          .style("left", left + "px")
          .style("top", top + "px")
          .style("pointer-events", "auto")
          .transition()
          .duration(200)
          .style("opacity", 1);
      })
      .on("mouseout", function() {
        d3.select(this).select("rect.event")
          .transition()
          .duration(200)
          .attr("stroke-width", 1)
          .style("filter", "drop-shadow(0px 2px 2px rgba(0,0,0,0.2))");

        setTimeout(() => {
          const tooltipElement = perEncounterTooltip.node();
          if (tooltipElement && !tooltipElement.matches(':hover')) {
              perEncounterTooltip
              .transition()
              .duration(200)
              .style("opacity", 0)
              .on("end", () => {
                  perEncounterTooltip.style("pointer-events", "none");
              });
          }
        }, 100);
      });

    perEncounterTooltip.on("mouseleave", function() {
      setTimeout(() => {
        perEncounterTooltip
          .transition()
          .duration(200)
          .style("opacity", 0)
          .on("end", () => {
            perEncounterTooltip.style("pointer-events", "none");
          });
      }, 300);
    });

    
    const timeIndicatorGroups = svg.selectAll("g.time-indicator")
      .data(processedData.filter(d => !d.parsedEnd)) 
      .enter()
      .append("g")
      .attr("class", "time-indicator");
    
    timeIndicatorGroups.append("line")
      .attr("class", "time-indicator-line")
      .attr("x1", d => xScale(d.parsedStart))
      .attr("x2", d => xScale(d.parsedStart))
      .attr("y1", d => {
        if (d.hasOwnProperty('lane')) {
          return d.laneY - 5;
        }
        const pos = yPositions[d.type];
        return pos.y - 5;
      })
      .attr("y2", d => {
        if (d.hasOwnProperty('lane')) {
          return d.laneY + d.laneHeight + 5;
        }
        const pos = yPositions[d.type];
        return pos.y + pos.height + 5;
      })
      .style("stroke", d => perEncounterColorScale(d.type))
      .style("stroke-width", 1)
      .style("stroke-dasharray", "3,2")
      .style("opacity", 0.6);
  });
}


async function loadAndDisplayEncounter(data, encounterId) {
  try {

    perEncounterOriginalTimelineData = data;

    const encounterEvents = data.filter(event => 
      event.id === encounterId ||
      (event.metadata && event.metadata.encounterId === encounterId) 
    );
    
    if (encounterEvents.length > 0) {
      createEncounterTimeline(encounterEvents);
    } else {
      document.getElementById('encounter-info').innerHTML = '<p>No events found for this encounter.</p>';
    }
  } catch (error) {
    console.error('Error loading event data:', error);
    document.getElementById('encounter-info').innerHTML = '<p>Error loading encounter data.</p>';
  }
}

window.addEventListener('resize', function() {
  if (perEncounterOriginalTimelineData.length > 0) {
    const encounterEvents = perEncounterOriginalTimelineData.filter(event => 
      event.id === encounterId || 
      (event.metadata && event.metadata.encounterId === encounterId)
    );
    
    if (encounterEvents.length > 0) {
      createEncounterTimeline(encounterEvents);
    }
  }
});

window.onload = loadAndDisplayEncounter;

function showTooltip(event, d) {
  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    
    const options = { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: userTimezone
    };
    
    return date.toLocaleString('en-US', options);
  };
  
  const startDate = new Date(d.start);
  const endDate = new Date(d.end);
  const durationMs = endDate.getTime() - startDate.getTime();
  const durationDays = Math.floor(durationMs / (1000 * 60 * 60 * 24));
  const durationHours = Math.floor((durationMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  
  const startDateStr = formatDate(d.start);
  const endDateStr = formatDate(d.end);
  
  let dateRangeDisplay;
  
  const startYear = startDate.getFullYear();
  const startMonth = startDate.getMonth();
  const startDay = startDate.getDate();
  const startHour = startDate.getHours();
  const startMinute = startDate.getMinutes();
  
  const endYear = endDate.getFullYear();
  const endMonth = endDate.getMonth();
  const endDay = endDate.getDate();
  const endHour = endDate.getHours();
  const endMinute = endDate.getMinutes();
  
  const isSameDay = startYear === endYear && startMonth === endMonth && startDay === endDay;
  const isSameTime = isSameDay && startHour === endHour && startMinute === endMinute;
  
  if (isSameTime) {
    dateRangeDisplay = `
      <div class="tooltip-date-range">
        <div class="date-single">
          <span class="date-value">${startDateStr}</span>
        </div>
      </div>
    `;
  } else if (isSameDay) {
    dateRangeDisplay = `
      <div class="tooltip-date-range">
        <div class="date-range">
          <span class="date-value">${startDateStr}</span>
          <span class="date-connector">to</span>
          <span class="date-value">${endDateStr}</span>
        </div>
        <div class="date-duration">
          <span class="duration-value">${durationHours} hour${durationHours !== 1 ? 's' : ''}</span>
        </div>
      </div>
    `;
  } else {
    dateRangeDisplay = `
      <div class="tooltip-date-range">
        <div class="date-range">
          <span class="date-value">${startDateStr}</span>
          <span class="date-connector">to</span>
          <span class="date-value">${endDateStr}</span>
        </div>
        <div class="date-duration">
          <span class="duration-value">${durationDays} day${durationDays !== 1 ? 's' : ''} ${durationHours} hour${durationHours !== 1 ? 's' : ''}</span>
        </div>
      </div>
    `;
  }
  
  let tooltipContent = `
    <div class="tooltip-header">${d.label}</div>
    <div class="tooltip-content">
      ${dateRangeDisplay}
  `;
  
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
          <div class="tooltip-item-type-header" data-type="${type}">${type} (${itemsByType[type].length})</div>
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
              parsedText = text; 
            }
          } else {
            console.warn('Marked library not available, using plain text');
            parsedText = text; 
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
          <div class="tooltip-item">
            <div class="tooltip-item-label">${item.label}</div>
            <div class="tooltip-item-date">${itemDate}</div>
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
  
  const tooltipNode = perEncounterTooltip.node();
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
  
  perEncounterTooltip.style("pointer-events", "auto");
  
  perEncounterTooltip
    .html(tooltipContent)
    .style("left", leftPosition + "px")
    .style("top", topPosition + "px")
    .style("opacity", 0)
    .classed("visible", false);
    
  perEncounterTooltip.node().offsetHeight;
  
  perEncounterTooltip
    .style("opacity", 1)
    .classed("visible", true);
}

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
    .attr("fill", d => perEncounterColorScale(d))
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

function hideTooltip() {
  perEncounterTooltip.classed("visible", false);
  perEncounterTooltip.style("opacity", 0);
  
  setTimeout(() => {
    perEncounterTooltip.style("pointer-events", "none");
  }, 300);
}

window.renderEncounterDetails = function(encounterId, allEvents) {
  console.log("----", encounterId, allEvents)
  const relatedEvents = allEvents.filter(e => {
    return e.type === "Encounter" && e.id === encounterId ||
           e.metadata?.encounterId === encounterId;
  });

  createEncounterTimeline(relatedEvents);

  const container = document.getElementById("per-encounter-container");
  container.style.display = "block";
  container.scrollIntoView({ behavior: "smooth" });
};
