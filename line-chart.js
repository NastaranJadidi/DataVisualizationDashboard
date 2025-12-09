/** Class representing the line chart view. */
class LineChart {
  /**
   * Creates a LineChart
   * @param globalApplicationState The shared global application state (has the data and map instance in it)
   */
  constructor(globalApplicationState) {
    // Set some class level variables
    this.globalApplicationState = globalApplicationState;
    
    // Set margins and dimensions
    this.margin = { top: 20, right: 20, bottom: 50, left: 80 };
    this.width = 700 - this.margin.left - this.margin.right;
    this.height = 500 - this.margin.top - this.margin.bottom;

    // Get the SVG element
    this.svg = d3.select('#line-chart');

    // Create scales
    this.xScale = d3.scaleTime()
      .range([0, this.width]);
    
    this.yScale = d3.scaleLinear()
      .range([this.height, 0]);

    // Create color scale for lines
    this.colorScale = d3.scaleOrdinal(d3.schemeCategory10);

    // Create line generator
    this.line = d3.line()
      .x(d => this.xScale(new Date(d.date)))
      .y(d => this.yScale(d.total_cases_per_million));

    // Filter and group continent data
    this.continentData = this.globalApplicationState.covidData
      .filter(d => d.iso_code.startsWith('OWID'));
    
    this.groupedContinentData = Array.from(
      d3.group(this.continentData, d => d.location),
      ([key, value]) => ({ location: key, values: value })
    );

    // Set initial domains
    this.xScale.domain(d3.extent(this.continentData, d => new Date(d.date)));
    this.yScale.domain([0, d3.max(this.continentData, d => d.total_cases_per_million)]);

    // Position the axes groups
    this.svg.select('#x-axis')
      .attr('transform', `translate(${this.margin.left},${this.height + this.margin.top})`);
    
    this.svg.select('#y-axis')
      .attr('transform', `translate(${this.margin.left},${this.margin.top})`);

    // Add axes
    const xAxis = d3.axisBottom(this.xScale)
      .ticks(d3.timeMonth.every(2))
      .tickFormat(d3.timeFormat('%b %Y'));
    
    const yAxis = d3.axisLeft(this.yScale)
      .tickFormat(d3.format(','));

    this.svg.select('#x-axis').call(xAxis);
    this.svg.select('#y-axis').call(yAxis);

    // Add axis labels
    this.svg.append('text')
      .attr('class', 'x-axis-label')
      .attr('text-anchor', 'middle')
      .attr('x', this.margin.left + this.width / 2)
      .attr('y', this.height + this.margin.top + 40)
      .text('Date');

    this.svg.append('text')
      .attr('class', 'y-axis-label')
      .attr('text-anchor', 'middle')
      .attr('transform', `rotate(-90)`)
      .attr('x', -(this.margin.top + this.height / 2))
      .attr('y', 30)
      .text('Total Cases per Million');

    // Draw initial continent lines
    this.drawLines(this.groupedContinentData);

    // Add interaction overlay
    this.overlay = this.svg.select('#overlay')
      .attr('transform', `translate(${this.margin.left},${this.margin.top})`);
    
    this.mouseLine = this.overlay.select('line')
      .style('stroke', '#999')
      .style('stroke-width', '1px')
      .style('display', 'none');

    // Add mouse interaction
    this.svg
      .on('mousemove', (event) => this.handleMouseMove(event))
      .on('mouseleave', () => this.handleMouseLeave());
  }

  /**
   * Draw lines on the chart
   * @param {Array} data Array of grouped data objects
   */
  drawLines(data) {
    const lines = this.svg.select('#lines')
      .attr('transform', `translate(${this.margin.left},${this.margin.top})`)
      .selectAll('.line')
      .data(data, d => d.location);

    // Remove old lines
    lines.exit().remove();

    // Add new lines
    lines.enter()
      .append('path')
      .attr('class', 'line')
      .merge(lines)
      .attr('d', d => this.line(d.values))
      .style('fill', 'none')
      .style('stroke', d => this.colorScale(d.location))
      .style('stroke-width', 2);
  }

  /**
   * Handle mouse movement over the chart
   * @param {Event} event Mouse event
   */
  handleMouseMove(event) {
    const mouseX = d3.pointer(event)[0] - this.margin.left;
    if (mouseX < 0 || mouseX > this.width) {
      this.handleMouseLeave();
      return;
    }

    // Show the vertical line
    this.mouseLine
      .style('display', 'block')
      .attr('x1', mouseX)
      .attr('x2', mouseX)
      .attr('y1', 0)
      .attr('y2', this.height);

    // Get date at mouse position
    const date = this.xScale.invert(mouseX);

    // Remove old tooltips
    this.overlay.selectAll('.tooltip-text').remove();

    // Get current data based on selection state
    const currentData = this.globalApplicationState.selectedLocations.length > 0
      ? this.getSelectedCountriesData()
      : this.groupedContinentData;

    // Add tooltips for each line
    currentData.forEach((d, i) => {
      // Find closest data point
      const bisect = d3.bisector(d => new Date(d.date)).left;
      const index = bisect(d.values, date);
      const dataPoint = d.values[index];
      
      if (!dataPoint) return;

      // Position tooltip
      const xPos = mouseX > this.width * 0.7
        ? mouseX - 160  // Show on left side near right edge
        : mouseX + 10;  // Show on right side
      
      this.overlay
        .append('text')
        .attr('class', 'tooltip-text')
        .attr('x', xPos)
        .attr('y', 20 + i * 20)
        .style('fill', this.colorScale(d.location))
        .text(`${d.location}: ${d3.format(',')(dataPoint.total_cases_per_million)}`);
    });
  }

  /**
   * Handle mouse leaving the chart
   */
  handleMouseLeave() {
    this.mouseLine.style('display', 'none');
    this.overlay.selectAll('.tooltip-text').remove();
  }

  /**
   * Get data for selected countries
   * @returns {Array} Array of grouped data objects for selected countries
   */
  getSelectedCountriesData() {
    const selectedData = this.globalApplicationState.covidData
      .filter(d => this.globalApplicationState.selectedLocations.includes(d.iso_code));
    
    return Array.from(
      d3.group(selectedData, d => d.location),
      ([key, value]) => ({ location: key, values: value })
    );
  }

  /**
   * Update the chart when countries are selected/deselected
   */
  updateSelectedCountries() {
    let data;
    let maxCases;

    if (this.globalApplicationState.selectedLocations.length > 0) {
      data = this.getSelectedCountriesData();
      maxCases = d3.max(data, d => d3.max(d.values, v => v.total_cases_per_million));
    } else {
      data = this.groupedContinentData;
      maxCases = d3.max(this.continentData, d => d.total_cases_per_million);
    }

    // Update y-scale domain based on selected data
    this.yScale.domain([0, maxCases]);

    // Update y-axis
    const yAxis = d3.axisLeft(this.yScale).tickFormat(d3.format(','));
    this.svg.select('#y-axis')
      .transition()
      .duration(750)
      .call(yAxis);

    // Update lines
    this.drawLines(data);

    // Clear any tooltips
    this.handleMouseLeave();
  }
}