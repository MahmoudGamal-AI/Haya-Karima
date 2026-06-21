# 🇪🇬 Haya Karima - Qena | Rural Development GeoAI Platform

[![Live Demo](https://img.shields.io/badge/Live_Demo-hayah--karima--ai.web.app-success?style=for-the-badge&logo=firebase)](https://hayah-karima-ai.web.app/)
[![React](https://img.shields.io/badge/React-18.x-blue?style=for-the-badge&logo=react)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-6.x-646CFF?style=for-the-badge&logo=vite)](https://vitejs.dev/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-4.x-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)
[![Mapbox](https://img.shields.io/badge/Mapbox-GeoAI-000000?style=for-the-badge&logo=mapbox)](https://www.mapbox.com/)

An advanced interactive platform showcasing the impact of the **Haya Karima (Decent Life)** initiative in the Qena Governorate, utilizing Geospatial Artificial Intelligence (GeoAI) techniques for data analysis and visualization. The platform provides 3D maps, real-time data, and interactive dashboards to track over 120 developmental projects serving approximately 1.5 million citizens across 86 villages in Upper Egypt.

## 🌟 Key Features

- **🌍 3D Maps:** Accurate geographical representation of villages and districts in Qena using Mapbox GL.
- **📊 Interactive Dashboard:** Live statistics and smart charts powered by Recharts to illustrate project completion rates.
- **🧠 GeoAI Analysis:** Geospatial AI techniques to analyze spatial data and provide deep insights into rural development.
- **🌓 Modern UI/UX:** Professional design supporting both Dark and Light modes, built with TailwindCSS and Radix UI.
- **⚡ High Performance:** Fast and responsive Single Page Application (SPA) built with React.js and Vite.
- **📱 Fully Responsive:** Perfectly supports all devices and screen sizes.

## 🛠️ Tech Stack

- **Frontend Framework:** React 18
- **Build Tool:** Vite 6
- **Styling:** Tailwind CSS 4, Radix UI (Shadcn)
- **Maps & GeoAI:** Mapbox GL, React Map GL, Turf.js
- **Animations:** Framer Motion
- **Data Visualization:** Recharts
- **Icons:** Lucide React, MUI Icons

## 🚀 Getting Started

### Prerequisites
- Node.js (Version 18 or higher)
- npm, yarn, or pnpm

### Installation Steps

1. **Clone the repository:**
   ```bash
   git clone https://github.com/MahmoudGamal-AI/Haya-Karima.git
   cd Haya-Karima
   ```

2. **Install dependencies:**
   ```bash
   npm install
   # or
   yarn install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```
   *The project will be running at: `http://localhost:5173`*

4. **Build the project for production:**
   ```bash
   npm run build
   ```

## 📁 Project Structure

```text
Haya-Karima/
├── public/               # Static assets and images
├── src/
│   ├── app/
│   │   ├── components/   # UI Components (Hero, Map3D, Dashboard, etc.)
│   │   ├── data/         # Local data and JSON/Excel files
│   │   ├── services/     # External services and API connections
│   │   └── App.tsx       # Main Application Component
│   ├── styles/           # Global styles and CSS
│   └── main.tsx          # Application entry point
├── package.json          # Project metadata and dependencies
└── vite.config.ts        # Vite configuration
```

## 🌐 Live Demo
You can browse the project live directly via the following link:
🔗 **[https://hayah-karima-ai.web.app](https://hayah-karima-ai.web.app)**

## 🤝 Contributing
Contributions are highly welcome! Feel free to fork the repository and open a Pull Request for new features or bug fixes.

## 📄 License
This project is open-source and available under the [MIT License](LICENSE).