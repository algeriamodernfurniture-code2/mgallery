import React, { useState } from '../wp-element-react.js';
import { Archive, ChevronDown, ChevronUp, Copy, Download, Edit3, Plus, Trash2, } from '../icons.js';
export const CriteriaStudioView = ({ criteriaCategories, criteria, criteriaTemplates, onCreateCriteriaCategory, onDeleteCriteriaCategory, onCreateCriterion, onUpdateCriterion, onDuplicateCriterion, onDeleteCriterion, onReorderCriterion, onSaveCriteriaTemplate, onApplyCriteriaTemplate, onDeleteCriteriaTemplate, onExportCriteriaCollection, }) => {
    // Criterion Builder Form State
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [categoryId, setCategoryId] = useState(criteriaCategories[0]?.id || 'ccat_visual');
    const [scaleType, setScaleType] = useState('1-10');
    const [minScore, setMinScore] = useState(1);
    const [maxScore, setMaxScore] = useState(10);
    const [allowDecimals, setAllowDecimals] = useState(true);
    const [weight, setWeight] = useState(2.0);
    const [importance, setImportance] = useState('high');
    const [guidance, setGuidance] = useState('');
    // Edit Criterion Modal State
    const [editingCriterion, setEditingCriterion] = useState(null);
    // Category creation state
    const [newCatName, setNewCatName] = useState('');
    const [newCatDesc, setNewCatDesc] = useState('');
    // Template creation state
    const [newTplName, setNewTplName] = useState('');
    const [newTplDesc, setNewTplDesc] = useState('');
    const [templateNotice, setTemplateNotice] = useState(null);
    const handleScalePresetChange = (nextScale) => {
        setScaleType(nextScale);
        if (nextScale === '1-5') {
            setMinScore(1);
            setMaxScore(5);
        }
        else if (nextScale === '1-10') {
            setMinScore(1);
            setMaxScore(10);
        }
        else if (nextScale === '0-100') {
            setMinScore(0);
            setMaxScore(100);
        }
    };
    const handleCreateSubmit = (e) => {
        e.preventDefault();
        if (!name.trim())
            return;
        onCreateCriterion({
            name: name.trim(),
            description: description.trim(),
            categoryId: categoryId || criteriaCategories[0]?.id || 'ccat_general',
            scaleType,
            minScore: Number(minScore),
            maxScore: Math.max(Number(minScore) + 1, Number(maxScore)),
            allowDecimals,
            weight: Math.max(0, Number(weight)),
            importance,
            enabled: true,
            guidance: guidance.trim(),
            archived: false,
        });
        setName('');
        setDescription('');
        setGuidance('');
    };
    const handleCreateCategorySubmit = (e) => {
        e.preventDefault();
        if (!newCatName.trim())
            return;
        onCreateCriteriaCategory(newCatName.trim(), newCatDesc.trim());
        setNewCatName('');
        setNewCatDesc('');
    };
    const handleCreateTemplateSubmit = (e) => {
        e.preventDefault();
        if (!newTplName.trim())
            return;
        const activeIds = criteria.filter((c) => c.enabled && !c.archived).map((c) => c.id);
        onSaveCriteriaTemplate(newTplName.trim(), newTplDesc.trim(), activeIds);
        setNewTplName('');
        setNewTplDesc('');
        setTemplateNotice('Saved reusable Criteria Template.');
        setTimeout(() => setTemplateNotice(null), 3000);
    };
    const sortedCriteria = [...criteria].sort((a, b) => a.orderIndex - b.orderIndex);
    return (React.createElement("div", { className: "space-y-10" },
        React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800" },
            React.createElement("div", null,
                React.createElement("p", { className: "text-xs font-mono uppercase tracking-widest text-zinc-500" }, "Weighted Evaluation Architecture"),
                React.createElement("h1", { className: "font-serif text-3xl sm:text-4xl font-normal tracking-tight text-zinc-900 dark:text-zinc-100 mt-1" }, "Custom Criteria Builder & Templates")),
            React.createElement("button", { type: "button", onClick: onExportCriteriaCollection, className: "px-3.5 py-2 text-xs font-medium bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:border-zinc-900 flex items-center gap-1.5" },
                React.createElement(Download, { className: "w-3.5 h-3.5" }),
                "Export Criteria Collection JSON")),
        React.createElement("div", { className: "grid grid-cols-1 lg:grid-cols-12 gap-8" },
            React.createElement("div", { className: "lg:col-span-5 space-y-6" },
                React.createElement("form", { onSubmit: handleCreateSubmit, className: "p-5 bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 space-y-4" },
                    React.createElement("div", { className: "flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2.5" },
                        React.createElement("h2", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" }, "Define Custom Criterion"),
                        React.createElement("span", { className: "text-[11px] font-mono text-zinc-500" }, "Normalized 0\u2013100 Engine")),
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Criterion Name *"),
                        React.createElement("input", { type: "text", required: true, value: name, onChange: (e) => setName(e.target.value), placeholder: "e.g. Spatial Geometry & Proportion", className: "w-full px-3 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" })),
                    React.createElement("div", { className: "grid grid-cols-2 gap-3" },
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Criterion Category"),
                            React.createElement("select", { value: categoryId, onChange: (e) => setCategoryId(e.target.value), className: "w-full px-3 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" }, criteriaCategories.map((cc) => (React.createElement("option", { key: cc.id, value: cc.id }, cc.name))))),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Importance Level"),
                            React.createElement("select", { value: importance, onChange: (e) => setImportance(e.target.value), className: "w-full px-3 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" },
                                React.createElement("option", { value: "low" }, "Low"),
                                React.createElement("option", { value: "standard" }, "Standard"),
                                React.createElement("option", { value: "high" }, "High"),
                                React.createElement("option", { value: "critical" }, "Critical")))),
                    React.createElement("div", { className: "grid grid-cols-3 gap-3" },
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Scoring Scale"),
                            React.createElement("select", { value: scaleType, onChange: (e) => handleScalePresetChange(e.target.value), className: "w-full px-2.5 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" },
                                React.createElement("option", { value: "1-5" }, "1\u20135 Scale"),
                                React.createElement("option", { value: "1-10" }, "1\u201310 Scale"),
                                React.createElement("option", { value: "0-100" }, "0\u2013100 Scale"),
                                React.createElement("option", { value: "custom" }, "Custom Range"))),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Min / Max"),
                            React.createElement("div", { className: "flex items-center gap-1" },
                                React.createElement("input", { type: "number", value: minScore, disabled: scaleType !== 'custom', onChange: (e) => setMinScore(Number(e.target.value)), className: "w-full px-2 py-2 text-xs font-mono bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 disabled:opacity-60" }),
                                React.createElement("span", { className: "text-zinc-400" }, "\u2013"),
                                React.createElement("input", { type: "number", value: maxScore, disabled: scaleType !== 'custom', onChange: (e) => setMaxScore(Number(e.target.value)), className: "w-full px-2 py-2 text-xs font-mono bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 disabled:opacity-60" }))),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Weight Multiplier"),
                            React.createElement("input", { type: "number", step: "0.1", min: "0", max: "20", value: weight, onChange: (e) => setWeight(Number(e.target.value)), className: "w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" }))),
                    React.createElement("label", { className: "flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300" },
                        React.createElement("input", { type: "checkbox", checked: allowDecimals, onChange: (e) => setAllowDecimals(e.target.checked) }),
                        "Allow decimal precision scores (e.g., 8.5 / 10)"),
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Description"),
                        React.createElement("input", { type: "text", value: description, onChange: (e) => setDescription(e.target.value), placeholder: "What aspect of the plate does this evaluate?", className: "w-full px-3 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" })),
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Scoring Rubric & Guidance"),
                        React.createElement("textarea", { rows: 2, value: guidance, onChange: (e) => setGuidance(e.target.value), placeholder: "Instructions for assigning high vs. low scores...", className: "w-full px-3 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" })),
                    React.createElement("button", { type: "submit", className: "w-full py-2.5 px-4 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 flex items-center justify-center gap-1.5" },
                        React.createElement(Plus, { className: "w-3.5 h-3.5" }),
                        "Add Criterion to Studio")),
                React.createElement("div", { className: "p-5 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-4" },
                    React.createElement("h3", { className: "font-serif text-lg text-zinc-900 dark:text-zinc-100" },
                        "Criteria Categories (",
                        criteriaCategories.length,
                        ")"),
                    React.createElement("form", { onSubmit: handleCreateCategorySubmit, className: "flex gap-2" },
                        React.createElement("input", { type: "text", required: true, value: newCatName, onChange: (e) => setNewCatName(e.target.value), placeholder: "New criteria category name...", className: "flex-1 px-2.5 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }),
                        React.createElement("button", { type: "submit", className: "px-3 py-1.5 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Add")),
                    React.createElement("div", { className: "divide-y divide-zinc-100 dark:divide-zinc-900 text-xs" }, criteriaCategories.map((cc) => {
                        const count = criteria.filter((c) => c.categoryId === cc.id).length;
                        return (React.createElement("div", { key: cc.id, className: "py-2 flex items-center justify-between" },
                            React.createElement("div", null,
                                React.createElement("span", { className: "font-medium text-zinc-900 dark:text-zinc-100" }, cc.name),
                                React.createElement("span", { className: "mx-1.5 text-zinc-400" }, "\u00B7"),
                                React.createElement("span", { className: "font-mono text-zinc-500 tabular-nums" },
                                    count,
                                    " criteria")),
                            count === 0 && (React.createElement("button", { type: "button", onClick: () => onDeleteCriteriaCategory(cc.id), className: "text-zinc-400 hover:text-rose-600", title: "Delete Unused Category" },
                                React.createElement(Trash2, { className: "w-3.5 h-3.5" })))));
                    })))),
            React.createElement("div", { className: "lg:col-span-7 space-y-8" },
                React.createElement("div", { className: "space-y-4" },
                    React.createElement("div", { className: "flex items-center justify-between" },
                        React.createElement("h2", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" },
                            "Configured Evaluation Criteria (",
                            criteria.length,
                            ")"),
                        React.createElement("span", { className: "text-xs font-mono text-zinc-500 tabular-nums" },
                            "Total Active Weight:",
                            ' ',
                            criteria
                                .filter((c) => c.enabled && !c.archived)
                                .reduce((acc, c) => acc + c.weight, 0)
                                .toFixed(1),
                            "\u00D7")),
                    React.createElement("div", { className: "border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800" }, sortedCriteria.map((crit, index) => {
                        const cat = criteriaCategories.find((c) => c.id === crit.categoryId);
                        return (React.createElement("div", { key: crit.id, className: `p-4 bg-white dark:bg-zinc-950 transition-colors ${!crit.enabled || crit.archived ? 'opacity-60' : ''}` },
                            React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-start justify-between gap-3" },
                                React.createElement("div", { className: "space-y-1" },
                                    React.createElement("div", { className: "flex items-center gap-2.5" },
                                        React.createElement("input", { type: "checkbox", checked: crit.enabled, onChange: () => onUpdateCriterion({
                                                ...crit,
                                                enabled: !crit.enabled,
                                                updatedAt: new Date().toISOString(),
                                            }), title: "Enable or disable criterion" }),
                                        React.createElement("span", { className: "font-medium text-sm text-zinc-900 dark:text-zinc-100" }, crit.name)),
                                    crit.description && (React.createElement("p", { className: "text-xs text-zinc-600 dark:text-zinc-400" }, crit.description)),
                                    crit.guidance && (React.createElement("p", { className: "text-[11px] text-zinc-500 italic" },
                                        "Rubric: ",
                                        crit.guidance)),
                                    React.createElement("p", { className: "text-[11px] font-mono text-zinc-500 pt-1" },
                                        React.createElement("span", null, cat?.name || 'General'),
                                        React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                        React.createElement("span", { className: "tabular-nums" },
                                            "Scale ",
                                            crit.minScore,
                                            "\u2013",
                                            crit.maxScore),
                                        React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                        React.createElement("span", { className: "tabular-nums font-semibold text-zinc-800 dark:text-zinc-200" },
                                            "Weight ",
                                            crit.weight,
                                            "\u00D7"),
                                        React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                        React.createElement("span", null,
                                            "Importance: ",
                                            crit.importance),
                                        React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                        React.createElement("span", null, crit.allowDecimals ? 'Decimals On' : 'Integers Only'))),
                                React.createElement("div", { className: "flex items-center gap-1 shrink-0" },
                                    React.createElement("button", { type: "button", onClick: () => onReorderCriterion(crit.id, -1), disabled: index === 0, className: "p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-25", title: "Move Up" },
                                        React.createElement(ChevronUp, { className: "w-3.5 h-3.5" })),
                                    React.createElement("button", { type: "button", onClick: () => onReorderCriterion(crit.id, 1), disabled: index === sortedCriteria.length - 1, className: "p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-25", title: "Move Down" },
                                        React.createElement(ChevronDown, { className: "w-3.5 h-3.5" })),
                                    React.createElement("button", { type: "button", onClick: () => setEditingCriterion(crit), className: "p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: "Edit Criterion" },
                                        React.createElement(Edit3, { className: "w-3.5 h-3.5" })),
                                    React.createElement("button", { type: "button", onClick: () => onDuplicateCriterion(crit.id), className: "p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: "Duplicate Criterion" },
                                        React.createElement(Copy, { className: "w-3.5 h-3.5" })),
                                    React.createElement("button", { type: "button", onClick: () => onUpdateCriterion({
                                            ...crit,
                                            archived: !crit.archived,
                                            enabled: crit.archived ? true : false,
                                            updatedAt: new Date().toISOString(),
                                        }), className: "p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: crit.archived ? 'Restore Criterion' : 'Archive Criterion' },
                                        React.createElement(Archive, { className: "w-3.5 h-3.5" })),
                                    React.createElement("button", { type: "button", onClick: () => onDeleteCriterion(crit.id), className: "p-1.5 text-zinc-500 hover:text-rose-600", title: "Delete Criterion" },
                                        React.createElement(Trash2, { className: "w-3.5 h-3.5" }))))));
                    }))),
                React.createElement("div", { className: "p-5 bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 space-y-4" },
                    React.createElement("div", null,
                        React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" },
                            "Reusable Criteria Templates (",
                            criteriaTemplates.length,
                            ")"),
                        React.createElement("p", { className: "text-xs text-zinc-500 mt-0.5" }, "Save or apply presets of criteria and weights. Editing a template never retroactively modifies saved historical ranking snapshots.")),
                    templateNotice && (React.createElement("p", { className: "text-xs font-mono text-emerald-600 dark:text-emerald-400" }, templateNotice)),
                    React.createElement("form", { onSubmit: handleCreateTemplateSubmit, className: "grid grid-cols-1 sm:grid-cols-3 gap-2.5" },
                        React.createElement("input", { type: "text", required: true, value: newTplName, onChange: (e) => setNewTplName(e.target.value), placeholder: "Template name (e.g. Product Design Jury)...", className: "px-3 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" }),
                        React.createElement("input", { type: "text", value: newTplDesc, onChange: (e) => setNewTplDesc(e.target.value), placeholder: "Template focus description...", className: "px-3 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" }),
                        React.createElement("button", { type: "submit", className: "px-4 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Save Active Criteria as Template")),
                    React.createElement("div", { className: "divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950" }, criteriaTemplates.map((tpl) => (React.createElement("div", { key: tpl.id, className: "p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3" },
                        React.createElement("div", null,
                            React.createElement("span", { className: "text-sm font-medium text-zinc-900 dark:text-zinc-100" }, tpl.name),
                            React.createElement("p", { className: "text-xs text-zinc-500" }, tpl.description),
                            React.createElement("p", { className: "text-[11px] font-mono text-zinc-400 mt-0.5" },
                                React.createElement("span", { className: "tabular-nums" },
                                    tpl.criteriaIds.length,
                                    " criteria"),
                                React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                React.createElement("span", null,
                                    "Saved ",
                                    new Date(tpl.updatedAt).toLocaleDateString()))),
                        React.createElement("div", { className: "flex items-center gap-2" },
                            React.createElement("button", { type: "button", onClick: () => {
                                    onApplyCriteriaTemplate(tpl.id);
                                    setTemplateNotice(`Applied template "${tpl.name}".`);
                                    setTimeout(() => setTemplateNotice(null), 3000);
                                }, className: "px-3 py-1.5 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Apply Template"),
                            React.createElement("button", { type: "button", onClick: () => onDeleteCriteriaTemplate(tpl.id), className: "p-1.5 text-zinc-400 hover:text-rose-600", title: "Delete Template" },
                                React.createElement(Trash2, { className: "w-3.5 h-3.5" })))))))))),
        editingCriterion && (React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" },
            React.createElement("div", { className: "w-full max-w-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4" },
                React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" },
                    "Edit Criterion: ",
                    editingCriterion.name),
                React.createElement("div", { className: "space-y-3" },
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Name"),
                        React.createElement("input", { type: "text", value: editingCriterion.name, onChange: (e) => setEditingCriterion({ ...editingCriterion, name: e.target.value }), className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                    React.createElement("div", { className: "grid grid-cols-3 gap-3" },
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Min Score"),
                            React.createElement("input", { type: "number", value: editingCriterion.minScore, onChange: (e) => setEditingCriterion({
                                    ...editingCriterion,
                                    minScore: Number(e.target.value),
                                }), className: "w-full px-3 py-2 text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Max Score"),
                            React.createElement("input", { type: "number", value: editingCriterion.maxScore, onChange: (e) => setEditingCriterion({
                                    ...editingCriterion,
                                    maxScore: Number(e.target.value),
                                }), className: "w-full px-3 py-2 text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Weight"),
                            React.createElement("input", { type: "number", step: "0.1", value: editingCriterion.weight, onChange: (e) => setEditingCriterion({
                                    ...editingCriterion,
                                    weight: Number(e.target.value),
                                }), className: "w-full px-3 py-2 text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }))),
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Description"),
                        React.createElement("input", { type: "text", value: editingCriterion.description, onChange: (e) => setEditingCriterion({ ...editingCriterion, description: e.target.value }), className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Scoring Guidance"),
                        React.createElement("textarea", { rows: 2, value: editingCriterion.guidance, onChange: (e) => setEditingCriterion({ ...editingCriterion, guidance: e.target.value }), className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }))),
                React.createElement("div", { className: "flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800" },
                    React.createElement("button", { type: "button", onClick: () => setEditingCriterion(null), className: "px-4 py-2 text-xs border border-zinc-300 dark:border-zinc-700" }, "Cancel"),
                    React.createElement("button", { type: "button", onClick: () => {
                            onUpdateCriterion({
                                ...editingCriterion,
                                updatedAt: new Date().toISOString(),
                            });
                            setEditingCriterion(null);
                        }, className: "px-4 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Save Criterion")))))));
};
