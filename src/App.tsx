import { useState } from 'react';
import axios from 'axios';
import { Pie, Bar } from 'react-chartjs-2';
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

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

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
  video_id: string;
  total_comentarios: number;
  sentimientos: Sentimientos;
  lista_comentarios: ClassifiedComment[];
  video_info?: VideoInfo;
}

type ChartType = 'pie' | 'bar';
type FilterType = 'Todos' | 'Positivo' | 'Neutral' | 'Negativo';

function App() {
  const [videoId, setVideoId] = useState<string>("iJ1rzW9JN_Y");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const [sentimientos, setSentimientos] = useState<Sentimientos | null>(null);
  const [totalComentarios, setTotalComentarios] = useState<number>(0);
  const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);
  const [chartData, setChartData] = useState<ChartData<'pie' | 'bar'> | null>(null);
  const [listaComentarios, setListaComentarios] = useState<ClassifiedComment[]>([]);
  const [chartType, setChartType] = useState<ChartType>('pie');
  const [filter, setFilter] = useState<FilterType>('Todos');

  const handleAnalyze = async () => {
    if (!videoId) {
      setError("Por favor, introduce un ID de video.");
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

    try {
      const response = await axios.get<ApiResponse>(`${API_URL}/analizar/`, {
        params: { video_id: videoId }
      });

      const data = response.data;
      setSentimientos(data.sentimientos);
      setTotalComentarios(data.total_comentarios);
      setListaComentarios(data.lista_comentarios);
      setVideoInfo(data.video_info || null);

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

    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.detail || "Error al analizar.");
      } else {
        setError("Ocurrió un error inesperado.");
      }
    } finally {
      setLoading(false);
    }
  };

  // Calcular porcentajes y sentimiento predominante
  const calcularEstadisticas = () => {
    if (!sentimientos || totalComentarios === 0) return null;

    const porcentajes = {
      Positivo: ((sentimientos.Positivo / totalComentarios) * 100).toFixed(1),
      Neutral: ((sentimientos.Neutral / totalComentarios) * 100).toFixed(1),
      Negativo: ((sentimientos.Negativo / totalComentarios) * 100).toFixed(1)
    };

    // Calcular score general (-100 a +100)
    const score = Math.round(
      ((sentimientos.Positivo - sentimientos.Negativo) / totalComentarios) * 100
    );

    // Determinar sentimiento predominante
    const max = Math.max(sentimientos.Positivo, sentimientos.Neutral, sentimientos.Negativo);
    let predominante: 'Positivo' | 'Neutral' | 'Negativo' = 'Neutral';
    if (max === sentimientos.Positivo) predominante = 'Positivo';
    else if (max === sentimientos.Negativo) predominante = 'Negativo';

    return { porcentajes, score, predominante };
  };

  const estadisticas = calcularEstadisticas();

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
            Analiza el sentimiento de los comentarios de YouTube
          </p>
          <div className="input-group">
            <input
              type="text"
              value={videoId}
              onChange={(e) => setVideoId(e.target.value)}
              placeholder="Pega el ID del video de YouTube"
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
                <div className="feature-icon-circle">😊</div>
                <span>Positivos</span>
              </div>
              <div className="feature-icon">
                <div className="feature-icon-circle">😐</div>
                <span>Neutrales</span>
              </div>
              <div className="feature-icon">
                <div className="feature-icon-circle">😞</div>
                <span>Negativos</span>
              </div>
            </div>
          )}
        </div>
      </header>

      {hasResults && (
        <main className="dashboard-grid">
          {/* Información del Video */}
          {videoInfo && (
            <div className="video-info-card">
              {videoInfo.thumbnail && (
                <img src={videoInfo.thumbnail} alt="Video thumbnail" className="video-thumbnail" />
              )}
              <div className="video-details">
                <h2>{videoInfo.title || 'Título no disponible'}</h2>
                <p className="video-channel">📺 {videoInfo.channel || 'Canal no disponible'}</p>
                {videoInfo.published_at && (
                  <p className="video-date">📅 {new Date(videoInfo.published_at).toLocaleDateString('es-ES', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}</p>
                )}
              </div>
            </div>
          )}

          {/* Tarjetas de KPI con Porcentajes */}
          <div className="kpi-card positivo">
            <h3>Positivos</h3>
            <p>{sentimientos.Positivo}</p>
            {estadisticas && <span className="kpi-percentage">{estadisticas.porcentajes.Positivo}%</span>}
          </div>
          <div className="kpi-card neutral">
            <h3>Neutrales</h3>
            <p>{sentimientos.Neutral}</p>
            {estadisticas && <span className="kpi-percentage">{estadisticas.porcentajes.Neutral}%</span>}
          </div>
          <div className="kpi-card negativo">
            <h3>Negativos</h3>
            <p>{sentimientos.Negativo}</p>
            {estadisticas && <span className="kpi-percentage">{estadisticas.porcentajes.Negativo}%</span>}
          </div>

          {/* Tarjeta de Estadísticas Generales */}
          {estadisticas && (
            <div className="stats-card">
              <h3>📊 Estadísticas Generales</h3>
              <div className="stats-grid">
                <div className="stat-item">
                  <span className="stat-label">Total Comentarios</span>
                  <span className="stat-value">{totalComentarios}</span>
                </div>
                <div className="stat-item">
                  <span className="stat-label">Sentimiento General</span>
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
                <Pie
                  data={chartData as ChartData<'pie'>}
                  options={chartOptions('pie')}
                />
              ) : (
                <Bar
                  data={chartData as ChartData<'bar'>}
                  options={chartOptions('bar')}
                />
              )}
            </div>
          </div>

          {/* Lista de Comentarios con Filtros */}
          <div className="comments-widget">
            <div className="comments-header">
              <h3>Comentarios Analizados ({filteredComments.length})</h3>

              <div className="sentiment-filters">
                <button
                  className={`filter-btn ${filter === 'Todos' ? 'active' : ''}`}
                  onClick={() => setFilter('Todos')}
                >
                  Todos
                </button>
                <button
                  className={`filter-btn positivo ${filter === 'Positivo' ? 'active' : ''}`}
                  onClick={() => setFilter('Positivo')}
                >
                  😊 Positivos
                </button>
                <button
                  className={`filter-btn neutral ${filter === 'Neutral' ? 'active' : ''}`}
                  onClick={() => setFilter('Neutral')}
                >
                  😐 Neutrales
                </button>
                <button
                  className={`filter-btn negativo ${filter === 'Negativo' ? 'active' : ''}`}
                  onClick={() => setFilter('Negativo')}
                >
                  😞 Negativos
                </button>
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
                <div className="no-comments">
                  <p>No hay comentarios con este filtro</p>
                </div>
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
  maintainAspectRatio: false,
  plugins: {
    title: {
      display: true, text: 'Resultados del Análisis', color: 'white', font: { size: 18 }
    },
    legend: {
      position: (type === 'pie' ? 'top' : 'bottom') as 'top' | 'bottom',
      labels: { color: 'white' }
    }
  },
  scales: (type === 'bar' ? {
    x: { ticks: { color: 'white' } },
    y: { ticks: { color: 'white' } }
  } : {
    x: { display: false },
    y: { display: false }
  })
});

export default App;