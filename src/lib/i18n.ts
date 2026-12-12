import { useSyncExternalStore } from "react";

export type Lang = "en" | "kn";
const KEY = "krishisetu.lang";
const listeners = new Set<() => void>();

function read(): Lang {
  try {
    return localStorage.getItem(KEY) === "kn" ? "kn" : "en";
  } catch {
    return "en";
  }
}

export function setLang(l: Lang) {
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* storage unavailable */
  }
  document.documentElement.lang = l;
  listeners.forEach((f) => f());
}

function subscribe(f: () => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** Selected language; English on the server, saved choice after hydration. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, read, () => "en");
}

const kn: Record<string, string> = {
  // Navigation
  Dashboard: "ಮುಖಪುಟ",
  "My Crops": "ನನ್ನ ಬೆಳೆಗಳು",
  Markets: "ಮಾರುಕಟ್ಟೆಗಳು",
  "Orders & Transport": "ಆರ್ಡರ್ ಮತ್ತು ಸಾರಿಗೆ",
  "AI Crop Advisor": "AI ಬೆಳೆ ಸಲಹೆಗಾರ",
  Profile: "ಪ್ರೊಫೈಲ್",
  "Browse Crops": "ಬೆಳೆಗಳನ್ನು ನೋಡಿ",
  "Purchase Orders": "ಖರೀದಿ ಆರ್ಡರ್‌ಗಳು",
  "Demand Planner": "ಬೇಡಿಕೆ ಯೋಜಕ",
  "Available Loads": "ಲಭ್ಯವಿರುವ ಸರಕು",
  "My Trips": "ನನ್ನ ಪ್ರಯಾಣಗಳು",
  "Vehicle Details": "ವಾಹನ ವಿವರಗಳು",
  "Sign out": "ಸೈನ್ ಔಟ್",
  Language: "ಭಾಷೆ",
  // Farmer dashboard
  "Add Crop": "ಬೆಳೆ ಸೇರಿಸಿ",
  "List your harvest": "ನಿಮ್ಮ ಫಸಲನ್ನು ಪಟ್ಟಿ ಮಾಡಿ",
  "Find Buyers": "ಖರೀದಿದಾರರನ್ನು ಹುಡುಕಿ",
  "Markets, hotels & more": "ಮಾರುಕಟ್ಟೆ, ಹೋಟೆಲ್ ಮತ್ತು ಇನ್ನಷ್ಟು",
  "Book Transport": "ಸಾರಿಗೆ ಬುಕ್ ಮಾಡಿ",
  "Share & save cost": "ಹಂಚಿಕೊಳ್ಳಿ, ಉಳಿಸಿ",
  "Crop Utilization": "ಬೆಳೆ ಬಳಕೆ",
  "Explore zero-waste uses": "ಶೂನ್ಯ ತ್ಯಾಜ್ಯ ಬಳಕೆಗಳು",
  "Let's get the best value for your crops today.": "ಇಂದು ನಿಮ್ಮ ಬೆಳೆಗೆ ಉತ್ತಮ ಬೆಲೆ ಪಡೆಯೋಣ.",
  "My Active Crop": "ನನ್ನ ಸಕ್ರಿಯ ಬೆಳೆ",
  "Manage Crops": "ಬೆಳೆಗಳನ್ನು ನಿರ್ವಹಿಸಿ",
  "Best Market for Your Crop": "ನಿಮ್ಮ ಬೆಳೆಗೆ ಉತ್ತಮ ಮಾರುಕಟ್ಟೆ",
  "See All Markets →": "ಎಲ್ಲಾ ಮಾರುಕಟ್ಟೆಗಳು →",
  "View Offers": "ಆಫರ್‌ಗಳನ್ನು ನೋಡಿ",
  Quantity: "ಪ್ರಮಾಣ",
  Available: "ಲಭ್ಯ",
  "Your price": "ನಿಮ್ಮ ಬೆಲೆ",
  // Group transport
  "GROUP TRANSPORT": "ಗುಂಪು ಸಾರಿಗೆ",
  "Join nearby farmers going to the same market and share transport expenses.":
    "ಅದೇ ಮಾರುಕಟ್ಟೆಗೆ ಹೋಗುವ ಹತ್ತಿರದ ರೈತರೊಂದಿಗೆ ಸೇರಿ ಸಾರಿಗೆ ವೆಚ್ಚ ಹಂಚಿಕೊಳ್ಳಿ.",
  "Create group": "ಗುಂಪು ರಚಿಸಿ",
  "Join group": "ಗುಂಪಿಗೆ ಸೇರಿ",
  Leave: "ಬಿಡಿ",
  Confirm: "ದೃಢೀಕರಿಸಿ",
  Departure: "ಹೊರಡುವ ದಿನ",
  Farmers: "ರೈತರು",
  "Combined load": "ಒಟ್ಟು ಸರಕು",
  "Total transport cost": "ಒಟ್ಟು ಸಾರಿಗೆ ವೆಚ್ಚ",
  "Est. share per 100 kg": "100 ಕೆಜಿಗೆ ಅಂದಾಜು ಪಾಲು",
  "Capacity left": "ಉಳಿದ ಸಾಮರ್ಥ್ಯ",
  "Your share": "ನಿಮ್ಮ ಪಾಲು",
  // Recommendations
  "Top 3 market recommendations": "ಅಗ್ರ 3 ಮಾರುಕಟ್ಟೆ ಶಿಫಾರಸುಗಳು",
  "Estimated net return": "ಅಂದಾಜು ನಿವ್ವಳ ಆದಾಯ",
  "Gross sale": "ಒಟ್ಟು ಮಾರಾಟ",
  Transport: "ಸಾರಿಗೆ",
  Handling: "ನಿರ್ವಹಣೆ",
  Distance: "ದೂರ",
  Rating: "ರೇಟಿಂಗ್",
  "Explain with AI": "AI ಮೂಲಕ ವಿವರಿಸಿ",
  "View on map": "ನಕ್ಷೆಯಲ್ಲಿ ನೋಡಿ",
  // Crop form
  "List a crop": "ಬೆಳೆ ಪಟ್ಟಿ ಮಾಡಿ",
  Crop: "ಬೆಳೆ",
  "Quality / grade": "ಗುಣಮಟ್ಟ / ಗ್ರೇಡ್",
  "Quantity (kg)": "ಪ್ರಮಾಣ (ಕೆಜಿ)",
  "Your listing price (₹ / kg)": "ನಿಮ್ಮ ಮಾರಾಟ ಬೆಲೆ (₹ / ಕೆಜಿ)",
  District: "ಜಿಲ್ಲೆ",
  "Village / pickup area": "ಗ್ರಾಮ / ಪಿಕಪ್ ಪ್ರದೇಶ",
  "Available from": "ಲಭ್ಯವಿರುವ ದಿನಾಂಕ",
  "Harvest date (optional)": "ಕೊಯ್ಲು ದಿನಾಂಕ (ಐಚ್ಛಿಕ)",
  "Publish listing": "ಪಟ್ಟಿ ಪ್ರಕಟಿಸಿ",
  "Reference price": "ಉಲ್ಲೇಖ ಬೆಲೆ",
  "Crop details": "ಬೆಳೆ ವಿವರಗಳು",
  "Location and evidence": "ಸ್ಥಳ ಮತ್ತು ಸಾಕ್ಷ್ಯ",
  "Record the actual crop.": "ನಿಜವಾದ ಬೆಳೆಯನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ.",
  "Show the overall harvest.": "ಒಟ್ಟು ಫಸಲನ್ನು ತೋರಿಸಿ.",
  "Move closer to show crop quality.": "ಗುಣಮಟ್ಟ ತೋರಿಸಲು ಹತ್ತಿರ ಬನ್ನಿ.",
  "Show visible damage honestly.": "ಹಾನಿ ಇದ್ದರೆ ಪ್ರಾಮಾಣಿಕವಾಗಿ ತೋರಿಸಿ.",
  "Keep the camera steady.": "ಕ್ಯಾಮೆರಾ ಸ್ಥಿರವಾಗಿರಲಿ.",
  "Avoid uploading unrelated videos.": "ಸಂಬಂಧವಿಲ್ಲದ ವೀಡಿಯೊ ಅಪ್‌ಲೋಡ್ ಮಾಡಬೇಡಿ.",
  // Voice
  "Voice assistant": "ಧ್ವನಿ ಸಹಾಯಕ",
  "Start listening": "ಕೇಳಲು ಪ್ರಾರಂಭಿಸಿ",
  "Stop listening": "ಕೇಳುವುದನ್ನು ನಿಲ್ಲಿಸಿ",
  "Speak answer": "ಉತ್ತರ ಹೇಳಿ",
  "Stop speaking": "ಮಾತು ನಿಲ್ಲಿಸಿ",
  Retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
  "Ask about markets, prices, crops or transport groups.": "ಮಾರುಕಟ್ಟೆ, ಬೆಲೆ, ಬೆಳೆ ಅಥವಾ ಸಾರಿಗೆ ಗುಂಪುಗಳ ಬಗ್ಗೆ ಕೇಳಿ.",
  "Type a question": "ಪ್ರಶ್ನೆ ಟೈಪ್ ಮಾಡಿ",
  Ask: "ಕೇಳಿ",
  "Listening…": "ಕೇಳುತ್ತಿದೆ…",
  "Thinking…": "ಯೋಚಿಸುತ್ತಿದೆ…",
  You: "ನೀವು",
  // Demo truck
  "Demo Transport Running": "ಡೆಮೊ ಸಾರಿಗೆ ಚಾಲನೆಯಲ್ಲಿದೆ",
  "Simulated journey — not live GPS tracking.": "ಅನುಕರಿಸಿದ ಪ್ರಯಾಣ — ನೇರ GPS ಟ್ರ್ಯಾಕಿಂಗ್ ಅಲ್ಲ.",
  Pause: "ವಿರಾಮ",
  Resume: "ಮುಂದುವರಿಸಿ",
  Reset: "ಮರುಹೊಂದಿಸಿ",
  Progress: "ಪ್ರಗತಿ",
  ETA: "ತಲುಪುವ ಸಮಯ",
  Route: "ಮಾರ್ಗ",
  Vehicle: "ವಾಹನ",
  Load: "ಸರಕು",
  Status: "ಸ್ಥಿತಿ",
  "In transit": "ಸಾಗಣೆಯಲ್ಲಿ",
  Arrived: "ತಲುಪಿದೆ",
};

export function translate(lang: Lang, s: string): string {
  return lang === "kn" ? (kn[s] ?? s) : s;
}

/** `t("English text")` returns the Kannada translation when Kannada is selected. */
export function useT() {
  const lang = useLang();
  return (s: string) => translate(lang, s);
}
