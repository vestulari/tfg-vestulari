/* Encarregat de fer la redirecció de totes es pantalles */

import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider";
import { RequireAuth } from "./auth/RequireAuth";
import Landing from "./pages/LandingPage";
import Login from "./pages/LogIn";
import Inici from "./pages/Inici";
// Font allotjada amb l'app (sense peticions a Google Fonts). Només els pesos que fa servir el CSS.
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/700.css";
import "./index.css";
import InvitacioDetall from "./pages/InvitacioDetall";
import Invitacions from "./pages/Invitacions";
import Compte from "./pages/Compte";
import CreacioPerfil from "./pages/CreacioPerfil";
import CreacioPlantillaPerfil from "./pages/CreacioPlantillaPerfil";
import CreacioEntitat from "./pages/CreacioEntitat";
import { CreacioEntitatLayout } from "./context/CreacioEntitatContext";
import Entitat from "./pages/Entitat";
import EntradaEntitat from "./pages/EntradaEntitat";
import EscenaActuacio from "./pages/EscenaActuacio";
import ConfiguracioEntitat from "./pages/ConfiguracioEntitat";
import RutaAdmin from "./components/RutaAdmin";
import Espectacles from "./pages/Espectacles";
import EspectacleDetall from "./pages/EspectacleDetall";
import EditaEspectacle from "./pages/EditaEspectacle";
import ActuacioDetall from "./pages/ActuacioDetall";
import EditaActuacio from "./pages/EditaActuacio";
import PersonesActuacio from "./pages/PersonesActuacio";
import { EsborranyActuacioLayout } from "./context/EsborranyActuacioContext";
import Interprets from "./pages/Interprets";
import PerfilDetall from "./pages/PerfilDetall";
import NouPerfil from "./pages/NouPerfil";
import EditaPerfil from "./pages/EditaPerfil";
import EditaPlantilla from "./pages/EditaPlantilla";
import Vestuari from "./pages/Vestuari";
import TipusPeca from "./pages/TipusPeca";
import TipusPecaDetall from "./pages/TipusPecaDetall";
import EditaTipusPeca from "./pages/EditaTipusPeca";
import PecaDetall from "./pages/PecaDetall";
import EditaPeca from "./pages/EditaPeca";
import ColorsVestuari from "./pages/ColorsVestuari";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />

          {/* Rutes que requereixen inici de sessió */}
          <Route element={<RequireAuth />}>
            <Route path="/inici" element={<Inici />} />
            <Route path="/compte" element={<Compte />} />
            <Route path="/invitacions" element={<Invitacions />} />
            <Route path="/invitacions/:id" element={<InvitacioDetall />} />
            <Route element={<CreacioEntitatLayout />}>
              <Route path="/entitats/nova" element={<CreacioEntitat />} />
              <Route path="/entitats/nova/plantilla" element={<CreacioPlantillaPerfil />} />
              <Route path="/entitats/nova/perfil" element={<CreacioPerfil />} />
            </Route>

            {/* Dins d'una entitat: Entitat la carrega i les pantalles de dins la fan servir */}
            <Route path="/entitat/:id" element={<Entitat />}>
              <Route index element={<EntradaEntitat />} />
              <Route path="configuracio" element={<ConfiguracioEntitat />} />
              {/* "El meu perfil" també és aquesta pantalla: l'API decideix qui pot veure cada perfil */}
              <Route path="perfils/:perfilId" element={<PerfilDetall />} />
              <Route path="vestuari" element={<Vestuari />} />
              <Route path="vestuari/tipus" element={<TipusPeca />} />
              <Route path="vestuari/tipus/:tipusId" element={<TipusPecaDetall />} />
              <Route path="vestuari/peces/:pecaId" element={<PecaDetall />} />
              <Route path="espectacles" element={<Espectacles />} />
              <Route path="espectacles/:espectacleId" element={<EspectacleDetall />} />
              <Route path="espectacles/:espectacleId/actuacions/:actuacioId" element={<ActuacioDetall />} />
              <Route path="espectacles/:espectacleId/actuacions/:actuacioId/persones" element={<PersonesActuacio />} />
              <Route path="espectacles/:espectacleId/actuacions/:actuacioId/escenes/:escenaId" element={<EscenaActuacio />} />

              {/* Només per als administradors */}
              <Route element={<RutaAdmin />}>
                <Route path="interprets" element={<Interprets />} />
                <Route path="perfils/nou" element={<NouPerfil />} />
                <Route path="perfils/:perfilId/editar" element={<EditaPerfil />} />
                <Route path="plantilla" element={<EditaPlantilla />} />
                <Route path="vestuari/tipus/nou" element={<EditaTipusPeca />} />
                <Route path="vestuari/tipus/:tipusId/editar" element={<EditaTipusPeca />} />
                <Route path="vestuari/peces/nova" element={<EditaPeca />} />
                <Route path="vestuari/peces/:pecaId/editar" element={<EditaPeca />} />
                <Route path="vestuari/colors" element={<ColorsVestuari />} />
                <Route path="espectacles/nou" element={<EditaEspectacle />} />
                <Route path="espectacles/:espectacleId/editar" element={<EditaEspectacle />} />
                {/* Crear i editar una actuació: el formulari, les persones i l'escenari comparteixen l'esborrany */}
                <Route path="espectacles/:espectacleId/actuacions/nova" element={<EsborranyActuacioLayout />}>
                  <Route index element={<EditaActuacio />} />
                  <Route path="persones" element={<PersonesActuacio />} />
                  <Route path="escenes/:escenaId" element={<EscenaActuacio />} />
                </Route>
                <Route path="espectacles/:espectacleId/actuacions/:actuacioId/editar" element={<EsborranyActuacioLayout />}>
                  <Route index element={<EditaActuacio />} />
                  <Route path="persones" element={<PersonesActuacio />} />
                  <Route path="escenes/:escenaId" element={<EscenaActuacio />} />
                </Route>
              </Route>
            </Route>
          </Route>


          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);