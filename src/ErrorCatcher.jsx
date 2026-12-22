import { Component } from 'react'

// Keeps the page alive when one part of it cannot be drawn.
export default class ErrorCatcher extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed
      ? <div className="class-message error" role="alert">This item cannot be shown, so students cannot use it either. Check its data with Edit, or hide it.</div>
      : this.props.children
  }
}
