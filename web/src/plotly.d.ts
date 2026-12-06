declare module 'plotly.js/dist/plotly.min.js' {
  const Plotly: {
    react: (el: HTMLElement, data: unknown[], layout?: Record<string, unknown>, config?: Record<string, unknown>) => Promise<unknown>
    purge: (el: HTMLElement) => void
    Plots: { resize: (el: HTMLElement) => Promise<unknown> | void }
  }
  export default Plotly
}
