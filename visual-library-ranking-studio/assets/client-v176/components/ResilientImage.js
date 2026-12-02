import React, { useState } from '../wp-element-react.js';
import { AlertTriangle, Image as ImageIcon, RefreshCw } from '../icons.js';
export const ResilientImage = ({ src, alt, title, className = '', focalPoint, fallbackLabel, fitMode, }) => {
    const [hasError, setHasError] = useState(false);
    if (!src || hasError) {
        return (React.createElement("div", { className: `flex flex-col items-center justify-center bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 p-4 text-center select-none ${className}` },
            React.createElement(ImageIcon, { className: "w-6 h-6 mb-2 opacity-60" }),
            React.createElement("span", { className: "text-xs font-medium line-clamp-2 max-w-[20ch]" }, fallbackLabel || alt || 'Visual Plate')));
    }
    const effectiveFit = fitMode || (className.includes('object-contain') ? 'contain' : 'cover');
    const style = focalPoint && effectiveFit === 'cover'
        ? {
            objectPosition: `${focalPoint.x}% ${focalPoint.y}%`,
            transform: focalPoint.zoom !== 1 ? `scale(${focalPoint.zoom})` : undefined,
        }
        : undefined;
    const fitClass = effectiveFit === 'contain' ? 'object-contain' : 'object-cover';
    return (React.createElement("img", { src: src, alt: alt, title: title, referrerPolicy: "no-referrer", onError: () => setHasError(true), style: style, className: `${fitClass} transition-transform duration-200 ${className}` }));
};
export class StudioErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, errorMessage: '' };
    }
    static getDerivedStateFromError(error) {
        return {
            hasError: true,
            errorMessage: error.message || 'An unexpected workspace error occurred.',
        };
    }
    render() {
        if (this.state.hasError) {
            let parsedDetails = null;
            try {
                parsedDetails = JSON.parse(this.state.errorMessage);
            }
            catch {
                // plain text error
            }
            return (React.createElement("div", { className: "min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 p-6" },
                React.createElement("div", { className: "max-w-lg w-full border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 rounded-xl" },
                    React.createElement("div", { className: "flex items-center gap-3 text-rose-600 dark:text-rose-400 mb-4" },
                        React.createElement(AlertTriangle, { className: "w-6 h-6 shrink-0" }),
                        React.createElement("h2", { className: "text-lg font-semibold" }, "Workspace Operation Interrupted")),
                    React.createElement("p", { className: "text-sm text-zinc-600 dark:text-zinc-400 mb-4" }, parsedDetails
                        ? `Workspace operation ${parsedDetails.operationType} failed on "${parsedDetails.path}": ${parsedDetails.error}`
                        : this.state.errorMessage),
                    React.createElement("button", { type: "button", onClick: () => this.setState({ hasError: false, errorMessage: '' }), className: "inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 rounded-lg hover:opacity-90 transition-opacity" },
                        React.createElement(RefreshCw, { className: "w-3.5 h-3.5" }),
                        "Resume Workspace"))));
        }
        return this.props.children;
    }
}
