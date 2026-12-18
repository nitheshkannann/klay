import Intro from './components/Intro'
import PullLamp from './theme/PullLamp'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Hero from './sections/Hero'
import Services from './sections/Services'
import Projects from './sections/Projects'
import WhyUs from './sections/WhyUs'
import About from './sections/About'
import Process from './sections/Process'
import Team from './sections/Team'
import Contact from './sections/Contact'

export default function App() {
  return (
    <>
      <Intro />
      <a href="#services" className="sr-only-text focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-ink focus:px-3 focus:py-2 focus:text-midnight">Skip to content</a>
      <PullLamp />
      <Navbar />
      <main>
        <Hero />
        <Services />
        <Projects />
        <WhyUs />
        <About />
        <Process />
        <Team />
        <Contact />
      </main>
      <Footer />
    </>
  )
}
