import { Component, type ReactNode } from "react";
import styles from "./styles.module.css";

type Props = {
  children: ReactNode;
  /** What to tell the reader when the example throws. */
  title?: string;
  detail?: string;
};

export default class ErrorBoundary extends Component<
  Props,
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    const { error } = this.state;
    if (!error) {
      return this.props.children;
    }
    const {
      title = "This live example could not start.",
      detail = "It needs WebAssembly and WebGL. The code is in the Code tab.",
    } = this.props;
    return (
      <div className={styles.error} role="alert">
        <strong>{title}</strong>
        <span>{detail}</span>
        <code>{error.message}</code>
      </div>
    );
  }
}
