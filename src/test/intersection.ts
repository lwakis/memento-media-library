/**
 * jsdom has no IntersectionObserver. Tests decide when the sentinel comes into
 * view, which is exactly what the incremental list needs.
 */
export class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = []

  callback: IntersectionObserverCallback
  options?: IntersectionObserverInit
  observed: Element[] = []

  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    this.callback = callback
    this.options = options
    MockIntersectionObserver.instances.push(this)
  }

  observe = (node: Element) => {
    this.observed.push(node)
  }

  unobserve = () => {}

  disconnect = () => {
    this.observed = []
  }

  takeRecords = () => []

  /** pretend the sentinel scrolled into view */
  enter() {
    this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver)
  }

  static latest() {
    return MockIntersectionObserver.instances[MockIntersectionObserver.instances.length - 1]
  }

  static reset() {
    MockIntersectionObserver.instances = []
  }
}
