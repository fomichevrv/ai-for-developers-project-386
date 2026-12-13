import { Route, Routes } from "react-router";

import { BookingPage } from "@/pages/booking";
import { LandingPage } from "@/pages/landing";

function App() {
  return (
    <Routes>
      <Route element={<LandingPage />} path="/" />
      <Route element={<BookingPage />} path="/booking" />
    </Routes>
  );
}

export default App;
