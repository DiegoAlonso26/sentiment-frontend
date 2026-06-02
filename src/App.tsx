import { useState } from 'react';
import axios from 'axios';
import { Pie, Bar } from 'react-chartjs-2';
import tiktokLogo from './assets/tiktok.png';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  Title,
  type ChartData,
  CategoryScale,
  LinearScale,
  BarElement
} from 'chart.js';
import './App.css';

ChartJS.register(
  ArcElement, Tooltip, Legend, Title,
  CategoryScale, LinearScale, BarElement
);

// --- 1. LEEMOS LAS VARIABLES DE ENTORNO ---
const API_YOUTUBE = import.meta.env.VITE_API_URL_YOUTUBE;
const API_TIKTOK = import.meta.env.VITE_API_URL_TIKTOK;

// --- INTERFACES ---
interface Sentimientos {
  Positivo: number;
  Neutral: number;
  Negativo: number;
}

interface ClassifiedComment {
  comentario: string;
  sentimiento: "Positivo" | "Neutral" | "Negativo";
}

interface VideoInfo {
  title?: string;
  channel?: string;
  thumbnail?: string;
  published_at?: string;
}

interface ApiResponse {
  video_id?: string;
  video_url?: string;
  total_comentarios: number;
  sentimientos: Sentimientos;
  lista_comentarios: ClassifiedComment[];
  video_info?: VideoInfo; // Opcional porque TikTok quizás no lo envía
}

type ChartType = 'pie' | 'bar';
type FilterType = 'Todos' | 'Positivo' | 'Neutral' | 'Negativo';

function App() {
  // Usamos 'inputLink' para recibir cualquier URL
  const [inputLink, setInputLink] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  // Estados de datos
  const [sentimientos, setSentimientos] = useState<Sentimientos | null>(null);
  const [totalComentarios, setTotalComentarios] = useState<number>(0);
  const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);
  const [chartData, setChartData] = useState<ChartData<'pie' | 'bar'> | null>(null);
  const [listaComentarios, setListaComentarios] = useState<ClassifiedComment[]>([]);

  // Estados de UI
  const [chartType, setChartType] = useState<ChartType>('pie');
  const [filter, setFilter] = useState<FilterType>('Todos');
  const [platform, setPlatform] = useState<'youtube' | 'tiktok' | null>(null);

  const handleAnalyze = async () => {
    if (!inputLink) {
      setError("Por favor, pega el enlace del video.");
      return;
    }

    setLoading(true);
    setError("");
    setChartData(null);
    setSentimientos(null);
    setListaComentarios([]);
    setVideoInfo(null);
    setTotalComentarios(0);
    setFilter('Todos');
    setPlatform(null);

    try {
      let response;
      let detectedPlatform: 'youtube' | 'tiktok' | null = null;

      // --- LÓGICA DE ENRUTAMIENTO ---

      // CASO A: ES YOUTUBE 🟥
      if (inputLink.includes("youtube.com") || inputLink.includes("youtu.be")) {
        detectedPlatform = 'youtube';
        // Regex para sacar el ID
        const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
        const match = inputLink.match(regExp);
        const youtubeId = (match && match[2].length === 11) ? match[2] : null;

        if (!youtubeId) throw new Error("Enlace de YouTube inválido.");

        // Llamamos al Backend 1 (IA Propia)
        response = await axios.get<ApiResponse>(`${API_YOUTUBE}/analizar/`, {
          params: { video_id: youtubeId }
        });
      }

      // CASO B: ES TIKTOK ⬛
      else if (inputLink.includes("tiktok.com")) {
        detectedPlatform = 'tiktok';
        // Limpiamos URL
        const cleanUrl = inputLink.split("?")[0];

        // Llamamos al Backend 2 (Vader + RapidAPI)
        response = await axios.get<ApiResponse>(`${API_TIKTOK}/analizar-tiktok/`, {
          params: { video_url: cleanUrl }
        });
      }

      else {
        throw new Error("Plataforma no soportada. Usa YouTube o TikTok.");
      }

      setPlatform(detectedPlatform);
      const data = response.data;

      // --- GUARDAR DATOS ---
      setSentimientos(data.sentimientos);
      setTotalComentarios(data.total_comentarios);
      setListaComentarios(data.lista_comentarios);

      // --- MANEJO DE VIDEO INFO ---
      if (data.video_info) {
        // Si el backend manda info (YouTube), la usamos
        setVideoInfo(data.video_info);
      } else if (detectedPlatform === 'tiktok') {
        // Si es TikTok (el backend no manda info visual), ponemos algo genérico
        setVideoInfo({
          title: "Video de TikTok",
          channel: "Usuario de TikTok",
          thumbnail: tiktokLogo, 
        });
      }

      // --- CONFIGURAR GRÁFICO ---
      const chartJsData: ChartData<'pie' | 'bar'> = {
        labels: ['Positivo', 'Neutral', 'Negativo'],
        datasets: [{
          label: 'Conteo de Sentimientos',
          data: [
            data.sentimientos.Positivo,
            data.sentimientos.Neutral,
            data.sentimientos.Negativo
          ],
          backgroundColor: [
            'rgba(75, 192, 192, 0.6)',
            'rgba(255, 206, 86, 0.6)',
            'rgba(255, 99, 132, 0.6)'
          ],
          borderColor: ['#FFF'],
          borderWidth: 1,
        }],
      };
      setChartData(chartJsData);

    } catch (err: any) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.detail || "Error al conectar con el servidor.");
      } else {
        setError(err.message || "Ocurrió un error inesperado.");
      }
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Cálculos estadísticos
  const calcularEstadisticas = () => {
    if (!sentimientos || totalComentarios === 0) return null;

    const score = Math.round(
      ((sentimientos.Positivo - sentimientos.Negativo) / totalComentarios) * 100
    );

    const max = Math.max(sentimientos.Positivo, sentimientos.Neutral, sentimientos.Negativo);
    let predominante: 'Positivo' | 'Neutral' | 'Negativo' = 'Neutral';
    if (max === sentimientos.Positivo) predominante = 'Positivo';
    else if (max === sentimientos.Negativo) predominante = 'Negativo';

    return {
      porcentajes: {
        Positivo: ((sentimientos.Positivo / totalComentarios) * 100).toFixed(1),
        Neutral: ((sentimientos.Neutral / totalComentarios) * 100).toFixed(1),
        Negativo: ((sentimientos.Negativo / totalComentarios) * 100).toFixed(1)
      },
      score,
      predominante
    };
  };

  const estadisticas = calcularEstadisticas();

  // Filtrado de comentarios
  const filteredComments = filter === 'Todos'
    ? listaComentarios
    : listaComentarios.filter(comment => comment.sentimiento === filter);

  const hasResults = sentimientos && chartData;

  return (
    <div className="App">
      <header className={`App-header ${hasResults ? 'compact' : ''}`}>
        <div className="header-content">
          <h1>Dashboard de Análisis de Sentimientos</h1>
          <p className="subtitle">
            Analiza comentarios de <span style={{ color: '#ff0050', fontWeight: 'bold' }}>YouTube</span> y <span style={{ color: '#00f2ea', fontWeight: 'bold' }}>TikTok</span> con IA
          </p>
          <div className="input-group">
            <input
              type="text"
              value={inputLink}
              onChange={(e) => setInputLink(e.target.value)}
              placeholder="Pega el enlace del video aquí..."
              disabled={loading}
            />
            <button onClick={handleAnalyze} disabled={loading}>
              {loading ? "Analizando..." : "Analizar"}
            </button>
          </div>

          {error && <p className="error">{error}</p>}

          {!hasResults && (
            <div className="feature-icons">
              <div className="feature-icon">
                <div className="feature-icon-circle">😊</div><span>Positivos</span>
              </div>
              <div className="feature-icon">
                <div className="feature-icon-circle">😐</div><span>Neutrales</span>
              </div>
              <div className="feature-icon">
                <div className="feature-icon-circle">😞</div><span>Negativos</span>
              </div>
            </div>
          )}
        </div>
      </header>

      {hasResults && (
        <main className="dashboard-grid">

          {/* Video Info */}
          {videoInfo && (
            <div className="video-info-card">
              {videoInfo.thumbnail && (
                <img src={videoInfo.thumbnail} alt="Video thumbnail" className="video-thumbnail" />
              )}
              <div className="video-details">
                <h2>{videoInfo.title || 'Título no disponible'}</h2>
                <p className="video-channel">
                  {platform === 'youtube' ? '📺' : '🎵'} {videoInfo.channel || 'Usuario'}
                </p>
                {videoInfo.published_at && (
                  <p className="video-date">📅 {new Date(videoInfo.published_at).toLocaleDateString()}</p>
                )}
              </div>
            </div>
          )}

          {/* KPIs */}
          <div className="kpi-card positivo">
            <h3>Positivos</h3>
            <p>{sentimientos?.Positivo}</p>
            {estadisticas && <span className="kpi-percentage">{estadisticas.porcentajes.Positivo}%</span>}
          </div>
          <div className="kpi-card neutral">
            <h3>Neutrales</h3>
            <p>{sentimientos?.Neutral}</p>
            {estadisticas && <span className="kpi-percentage">{estadisticas.porcentajes.Neutral}%</span>}
          </div>
          <div className="kpi-card negativo">
            <h3>Negativos</h3>
            <p>{sentimientos?.Negativo}</p>
            {estadisticas && <span className="kpi-percentage">{estadisticas.porcentajes.Negativo}%</span>}
          </div>

          {/* Estadísticas Generales */}
          {estadisticas && (
            <div className="stats-card">
              <h3>📊 Estadísticas Generales</h3>
              <div className="stats-grid">
                <div className="stat-item">
                  <span className="stat-label">Total</span>
                  <span className="stat-value">{totalComentarios}</span>
                </div>
                <div className="stat-item">
                  <span className="stat-label">Score</span>
                  <span className={`stat-value score-${estadisticas.score >= 0 ? 'positive' : 'negative'}`}>
                    {estadisticas.score > 0 ? '+' : ''}{estadisticas.score}
                  </span>
                </div>
                <div className="stat-item predominante">
                  <span className="stat-label">Predominante</span>
                  <span className={`stat-badge ${estadisticas.predominante.toLowerCase()}`}>
                    {estadisticas.predominante === 'Positivo' && '😊 Positivo'}
                    {estadisticas.predominante === 'Neutral' && '😐 Neutral'}
                    {estadisticas.predominante === 'Negativo' && '😞 Negativo'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Gráfico */}
          <div className="chart-widget">
            <div className="chart-toggle">
              <button onClick={() => setChartType('pie')} className={chartType === 'pie' ? 'active' : ''}>Pastel</button>
              <button onClick={() => setChartType('bar')} className={chartType === 'bar' ? 'active' : ''}>Barras</button>
            </div>
            <div className="chart-container">
              {chartType === 'pie' ? (
                <Pie data={chartData as ChartData<'pie'>} options={chartOptions('pie')} />
              ) : (
                <Bar data={chartData as ChartData<'bar'>} options={chartOptions('bar')} />
              )}
            </div>
          </div>

          {/* Comentarios */}
          <div className="comments-widget">
            <div className="comments-header">
              <h3>Comentarios ({filteredComments.length})</h3>
              <div className="sentiment-filters">
                <button className={`filter-btn ${filter === 'Todos' ? 'active' : ''}`} onClick={() => setFilter('Todos')}>Todos</button>
                <button className={`filter-btn positivo ${filter === 'Positivo' ? 'active' : ''}`} onClick={() => setFilter('Positivo')}>Positivos</button>
                <button className={`filter-btn neutral ${filter === 'Neutral' ? 'active' : ''}`} onClick={() => setFilter('Neutral')}>Neutrales</button>
                <button className={`filter-btn negativo ${filter === 'Negativo' ? 'active' : ''}`} onClick={() => setFilter('Negativo')}>Negativos</button>
              </div>
            </div>
            <ul className="comments-container">
              {filteredComments.length > 0 ? (
                filteredComments.map((comment, index) => (
                  <li key={index} className={`comment-item ${comment.sentimiento.toLowerCase()}`}>
                    <span className="comment-sentiment-dot"></span>
                    <p>{comment.comentario}</p>
                  </li>
                ))
              ) : (
                <div className="no-comments"><p>No hay comentarios.</p></div>
              )}
            </ul>
          </div>

        </main>
      )}
    </div>
  );
}

const chartOptions = (type: ChartType) => ({
  responsive: true,
  maintainAspectRatio: type === 'bar' ? false : true, // Pie mantiene su forma circular, Bar llena el espacio
  plugins: {
    title: { 
      display: true, 
      text: 'Distribución de Sentimientos', 
      color: 'white', 
      font: { size: 18, weight: 'bold' as const },
      padding: { bottom: 20 }
    },
    legend: { 
      position: 'bottom' as const,
      labels: { color: 'white', padding: 20, font: { size: 12 } } 
    },
    tooltip: {
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      titleFont: { size: 14 },
      bodyFont: { size: 14 },
      padding: 12,
      cornerRadius: 8
    }
  },
  scales: (type === 'bar' ? { 
    x: { 
      ticks: { color: 'rgba(255, 255, 255, 0.8)', font: { size: 12 } },
      grid: { display: false }
    }, 
    y: { 
      ticks: { color: 'rgba(255, 255, 255, 0.8)', font: { size: 12 } },
      grid: { color: 'rgba(255, 255, 255, 0.1)' }
    } 
  } : { 
    x: { display: false }, 
    y: { display: false } 
  })
});

export default App;