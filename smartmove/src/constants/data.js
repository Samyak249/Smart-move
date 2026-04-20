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

export const CITIES = [
  { name: "Dehradun",   coords: [78.0322, 30.3165] },
  { name: "Delhi",      coords: [77.2090, 28.6139] },
  { name: "Mumbai",     coords: [72.8777, 19.0760] },
  { name: "Bangalore",  coords: [77.5946, 12.9716] },
  { name: "Pune",       coords: [73.8567, 18.5204] },
  { name: "Hyderabad",  coords: [78.4867, 17.3850] },
  { name: "Chennai",    coords: [80.2707, 13.0827] },
  { name: "Kolkata",    coords: [88.3639, 22.5726] },
  { name: "Jaipur",     coords: [75.7873, 26.9124] },
  { name: "Ahmedabad",  coords: [72.5714, 23.0225] },
  { name: "Lucknow",    coords: [80.9462, 26.8467] },
  { name: "Chandigarh", coords: [76.7794, 30.7333] },
  { name: "Indore",     coords: [75.8577, 22.7196] },
  { name: "Bhopal",     coords: [77.4126, 23.2599] },
  { name: "Nagpur",     coords: [79.0882, 21.1458] },
  { name: "Kochi",      coords: [76.2673,  9.9312] },
  { name: "Surat",      coords: [72.8311, 21.1702] },
  { name: "Vadodara",   coords: [73.1812, 22.3072] },
  { name: "Patna",      coords: [85.1376, 25.5941] },
  { name: "Noida",      coords: [77.3910, 28.5355] },
];
