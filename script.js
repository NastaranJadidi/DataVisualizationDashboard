// ******* DATA LOADING *******
// We took care of that for you
async function loadData() {
  try {
    // Load both data files concurrently for better performance
    const [covidData, mapData] = await Promise.all([
      d3.csv('data/owid-covid.csv', d => ({
        ...d,
        // Convert numeric strings to numbers
        total_cases_per_million: +d.total_cases_per_million || 0
      })),
      d3.json('data/world.json')
    ]);
    
    return { covidData, mapData };
  } catch (error) {
    console.error('Error loading data:', error);
    throw error;
  }
}

// ******* STATE MANAGEMENT *******
// This should be all you need, but feel free to add to this if you need to 
// communicate across the visualizations
const globalApplicationState = {
  selectedLocations: [],
  covidData: null,
  mapData: null,
  worldMap: null,
  lineChart: null,
};

//******* APPLICATION MOUNTING *******
loadData().then((loadedData) => {
  console.log('Here is the imported data:', loadedData.covidData);

  // Store the loaded data into the globalApplicationState
  globalApplicationState.covidData = loadedData.covidData;
  globalApplicationState.mapData = loadedData.mapData;

  // Creates the view objects with the global state passed in 
  const worldMap = new MapVis(globalApplicationState);
  const lineChart = new LineChart(globalApplicationState);

  // Store the visualization instances in the global state
  globalApplicationState.worldMap = worldMap;
  globalApplicationState.lineChart = lineChart;

  // Add interaction for Clear Selected Countries button
  d3.select('#clear-button')
    .on('click', () => {
      // Clear the selected locations array
      globalApplicationState.selectedLocations = [];
      
      // Update both visualizations
      worldMap.updateSelectedCountries();
      lineChart.updateSelectedCountries();
    });

}).catch(error => {
  // Handle any errors that occur during data loading or visualization creation
  console.error('Failed to initialize application:', error);
  // You might want to show an error message to the user here
  d3.select('body')
    .append('div')
    .attr('class', 'error-message')
    .style('color', 'red')
    .style('text-align', 'center')
    .style('margin-top', '20px')
    .text('Failed to load visualization. Please check the console for details.');
});