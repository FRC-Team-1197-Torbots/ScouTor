import { BrowserRouter, Routes, Route } from "react-router-dom";
import { EventProvider } from "./store/EventContext";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import MatchScouting from "./pages/MatchScouting";
import PitScouting from "./pages/PitScouting";
import MatchStrategy from "./pages/MatchStrategy";
import MatchStrategyEmpty from "./pages/MatchStrategyEmpty";
import MatchStrategyDetail from "./pages/MatchStrategyDetail";
import AllianceSelectionSim from "./pages/AllianceSelectionSim";
import AllianceSelectionAid from "./pages/AllianceSelectionAid";
import DataAnalysis from "./pages/DataAnalysis";
import Sync from "./pages/Sync";

export default function App() {
  return (
    <EventProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="match-scouting" element={<MatchScouting />} />
            <Route path="pit-scouting" element={<PitScouting />} />
            <Route path="match-strategy" element={<MatchStrategy />}>
              <Route index element={<MatchStrategyEmpty />} />
              <Route path=":matchKey" element={<MatchStrategyDetail />} />
            </Route>
            <Route path="alliance-sim" element={<AllianceSelectionSim />} />
            <Route path="alliance-aid" element={<AllianceSelectionAid />} />
            <Route path="data" element={<DataAnalysis />} />
            <Route path="sync" element={<Sync />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </EventProvider>
  );
}
