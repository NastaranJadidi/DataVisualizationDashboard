/** Class representing the map view. */
class MapVis {
  /**
   * Creates a Map Visualization
   * @param globalApplicationState The shared global application state (has the data and the line chart instance in it)
   */
  constructor(globalApplicationState) {
    this.globalApplicationState = globalApplicationState;

    // Set up the map projection
    const projection = d3.geoWinkel3()
      .scale(150) // This sets the size of the map
      .translate([400, 250]); // This moves the map to the center of the SVG

    // Create the path generator
    this.path = d3.geoPath().projection(projection);

    // Create the graticule generator
    const graticule = d3.geoGraticule();

    // Get the SVG element
    this.svg = d3.select('#map');

    // Add graticules
    d3.select('#graticules')
      .append('path')
      .datum(graticule)
      .attr('class', 'graticule')
      .attr('d', this.path)
      .style('fill', 'none')
      .style('stroke', '#ddd')
      .style('stroke-width', '0.5px');

    // Add the outline
    d3.select('#graticules')
      .append('path')
      .datum(graticule.outline())
      .attr('class', 'graticule-outline')
      .attr('d', this.path)
      .style('fill', 'none')
      .style('stroke', '#333')
      .style('stroke-width', '1px');

    // Process the COVID data to get max cases per million for each country
    const countryMaxCases = new Map();
    this.globalApplicationState.covidData.forEach(d => {
      const current = countryMaxCases.get(d.iso_code) || 0;
      countryMaxCases.set(d.iso_code, Math.max(current, d.total_cases_per_million || 0));
    });

    // Create color scale
    const maxCases = Math.max(...countryMaxCases.values());
    this.colorScale = d3.scaleSequential()
      .domain([0, maxCases])
      .interpolator(d3.interpolateBlues);

    // Draw countries
    const countries = d3.select('#countries')
      .selectAll('path')
      .data(topojson.feature(this.globalApplicationState.mapData, 
        this.globalApplicationState.mapData.objects.countries).features)
      .join('path')
      .attr('class', 'country')
      .attr('d', this.path)
      .attr('fill', d => {
        const cases = countryMaxCases.get(d.id);
        return cases ? this.colorScale(cases) : '#ccc';
      })
      .on('click', (event, d) => {
        const countryId = d.id;
        const selectedIndex = this.globalApplicationState.selectedLocations.indexOf(countryId);
        
        if (selectedIndex === -1) {
          // Add country if not selected
          this.globalApplicationState.selectedLocations.push(countryId);
        } else {
          // Remove country if already selected
          this.globalApplicationState.selectedLocations.splice(selectedIndex, 1);
        }
        
        // Update both visualizations
        this.updateSelectedCountries();
        this.globalApplicationState.lineChart.updateSelectedCountries();
      });

    // Add legend
    const legendWidth = 200;
    const legendHeight = 20;
    const legendX = 20;
    const legendY = 450;

    // Create gradient
    const gradient = this.svg.append('defs')
      .append('linearGradient')
      .attr('id', 'legend-gradient')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '100%')
      .attr('y2', '0%');

    gradient.selectAll('stop')
      .data(d3.range(0, 1.1, 0.1))
      .join('stop')
      .attr('offset', d => d * 100 + '%')
      .attr('stop-color', d => this.colorScale(d * maxCases));

    // Add legend rectangle
    this.svg.append('rect')
      .attr('x', legendX)
      .attr('y', legendY)
      .attr('width', legendWidth)
      .attr('height', legendHeight)
      .style('fill', 'url(#legend-gradient)');

    // Add legend labels
    const format = d3.format(',');
    this.svg.append('text')
      .attr('x', legendX)
      .attr('y', legendY - 5)
      .text('0');

    this.svg.append('text')
      .attr('x', legendX + legendWidth)
      .attr('y', legendY - 5)
      .attr('text-anchor', 'end')
      .text(format(maxCases));

    this.svg.append('text')
      .attr('x', legendX + legendWidth / 2)
      .attr('y', legendY - 5)
      .attr('text-anchor', 'middle')
      .text('Cases per Million');

    // Add clear button functionality
    d3.select('#clear-button').on('click', () => {
      this.globalApplicationState.selectedLocations = [];
      this.updateSelectedCountries();
      this.globalApplicationState.lineChart.updateSelectedCountries();
    });
  }

  /**
   * Updates the selected countries on the map visualization
   */
  updateSelectedCountries() {
    // Update the selection styling
    d3.select('#countries')
      .selectAll('path')
      .classed('selected', d => 
        this.globalApplicationState.selectedLocations.includes(d.id));
  }
}