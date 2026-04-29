export const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
export const API_BASE     = import.meta.env.VITE_API_BASE || "http://localhost:3001/api";

export const facilities = [
  { id: "hospitals",    label: "Hospitals",     icon: "🏥" },
  { id: "schools",      label: "Schools",       icon: "🏫" },
  { id: "gyms",         label: "Gyms",          icon: "🏋️" },
  { id: "parks",        label: "Parks",         icon: "🌳" },
  { id: "supermarkets", label: "Supermarkets",  icon: "🛒" },
  { id: "offices",      label: "Corp. Offices", icon: "🏢" },
];

export const facilityColors = {
  hospitals:    "#ef4444",
  schools:      "#3b82f6",
  gyms:         "#8b5cf6",
  parks:        "#22c55e",
  supermarkets: "#f59e0b",
  offices:      "#06b6d4",
};

// OSM name = the exact name Overpass area query uses
// Some cities have different common vs OSM names
export const CITIES = [
  { name: "Dehradun",    osmName: "Dehradun",      coords: [78.0322, 30.3165] },
  { name: "Delhi",       osmName: "Delhi",          coords: [77.2090, 28.6139] },
  { name: "Mumbai",      osmName: "Mumbai",         coords: [72.8777, 19.0760] },
  { name: "Bangalore",   osmName: "Bengaluru",      coords: [77.5946, 12.9716] },
  { name: "Pune",        osmName: "Pune",           coords: [73.8567, 18.5204] },
  { name: "Hyderabad",   osmName: "Hyderabad",      coords: [78.4867, 17.3850] },
  { name: "Chennai",     osmName: "Chennai",        coords: [80.2707, 13.0827] },
  { name: "Kolkata",     osmName: "Kolkata",        coords: [88.3639, 22.5726] },
  { name: "Jaipur",      osmName: "Jaipur",         coords: [75.7873, 26.9124] },
  { name: "Ahmedabad",   osmName: "Ahmedabad",      coords: [72.5714, 23.0225] },
  { name: "Lucknow",     osmName: "Lucknow",        coords: [80.9462, 26.8467] },
  { name: "Chandigarh",  osmName: "Chandigarh",     coords: [76.7794, 30.7333] },
  { name: "Indore",      osmName: "Indore",         coords: [75.8577, 22.7196] },
  { name: "Bhopal",      osmName: "Bhopal",         coords: [77.4126, 23.2599] },
  { name: "Nagpur",      osmName: "Nagpur",         coords: [79.0882, 21.1458] },
  { name: "Kochi",       osmName: "Kochi",          coords: [76.2673,  9.9312] },
  { name: "Surat",       osmName: "Surat",          coords: [72.8311, 21.1702] },
  { name: "Vadodara",    osmName: "Vadodara",       coords: [73.1812, 22.3072] },
  { name: "Patna",       osmName: "Patna",          coords: [85.1376, 25.5941] },
  { name: "Noida",       osmName: "Noida",          coords: [77.3910, 28.5355] },
];
