import { StrictMode, Component } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import '@fontsource-variable/inter'
import '@fontsource-variable/lora'
import './styles/globals.css'
import './styles/app.css'
import App from './App'
import { bootstrap } from './stores/useFolio'
import { englishVoices } from './services/listening/voices'

// Request the voice list during startup without playing anything.
englishVoices()

function Failure({ error }) {
  return (
    <main className="container-folio">
      <h1>Không thể mở Folio</h1>
      <p>Kiểm tra quyền lưu trữ của trình duyệt. Hãy giữ nguyên dữ liệu trang web.</p>
      <p>{error.message}</p>
      <button className="btn mt-4" onClick={() => location.reload()}>
        Thử lại
      </button>
    </main>
  )
}
class Boundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) {
    return { error }
  }
  render() {
    return this.state.error ? <Failure error={this.state.error} /> : this.props.children
  }
}
const root = createRoot(document.getElementById('root'))
import('./database/catalog')
  .then((m) => m.loadCatalog())
  .then(bootstrap)
  .then(() =>
    root.render(
      <StrictMode>
        <Boundary>
          <HashRouter>
            <App />
          </HashRouter>
        </Boundary>
      </StrictMode>,
    ),
  )
  .catch((error) => root.render(<Failure error={error} />))
