import { createContext, useContext, useReducer, useEffect } from "react";
import { registerUser } from "../api";
 
const AppContext = createContext(null);
 
const INITIAL = {
  // Navigation
  screen: "search",           // search | results | navigate | add | browse
  // User
  user: null,
  // Journey search
  searchForm: { originName: "", destinationName: "", originLat: null, originLng: null, destinationLat: null, destinationLng: null },
  // Results
  journeyResult: null,        // full JourneySearchResponse from API
  selectedOption: null,       // the chosen JourneyOption
  // Active navigation
  activeLegIndex: 0,
  // UI
  loading: false,
  error: null,
};
 
function reducer(state, action) {
  switch (action.type) {
    case "SET_SCREEN":
      return { ...state, screen: action.screen, error: null };
    case "SET_USER":
      return { ...state, user: action.user };
    case "SET_SEARCH_FORM":
      return { ...state, searchForm: { ...state.searchForm, ...action.patch } };
    case "SEARCH_START":
      return { ...state, loading: true, error: null };
    case "SEARCH_SUCCESS":
      return { ...state, loading: false, journeyResult: action.result, screen: "results" };
    case "SEARCH_ERROR":
      return { ...state, loading: false, error: action.error };
    case "SELECT_OPTION":
      return { ...state, selectedOption: action.option, activeLegIndex: 0, screen: "navigate" };
    case "NEXT_LEG":
      return { ...state, activeLegIndex: Math.min(state.activeLegIndex + 1, (state.selectedOption?.legs?.length ?? 1) - 1) };
    case "PREV_LEG":
      return { ...state, activeLegIndex: Math.max(state.activeLegIndex - 1, 0) };
    case "RESET_JOURNEY":
      return { ...state, journeyResult: null, selectedOption: null, activeLegIndex: 0, screen: "search" };
    case "CLEAR_ERROR":
      return { ...state, error: null };
    default:
      return state;
  }
}
 
export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, INITIAL);
 
  // Register device on first load
  useEffect(() => {
    let deviceId = localStorage.getItem("trekkng_device_id");
    if (!deviceId) {
      deviceId = `device_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      localStorage.setItem("trekkng_device_id", deviceId);
    }
    registerUser(deviceId)
      .then(user => dispatch({ type: "SET_USER", user }))
      .catch(() => {});  // silently fail — user can still use app
  }, []);
 
  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  );
}
 
export function useApp() {
  return useContext(AppContext);
}