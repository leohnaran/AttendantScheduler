import { useState, useEffect, useMemo, ChangeEvent } from 'react'
import toast from 'react-hot-toast'
import { t } from '../i18n/translations'
import RulesView from './RulesView'
import { useConfirm } from '../hooks/useConfirm'
import { useAppStore, Blueprint, AppState } from '../store/useAppStore'
import { Area, Shift, Position, RuleOptions } from '../types/models'

interface ConfigViewProps {
  language: string;
}

interface AreaForm {
  name: string;
  capability: string;
  style: { backgroundColor: string; color: string };
  limitType: string;
  limitValue: string;
}

interface PositionForm {
  name: string;
  areaId: string;
  type: string;
  limitType: string;
  limitValue: string;
  section: string;
  keyMan?: boolean;
  timeNote?: string;
  validShifts?: string[];
  mirrorOf?: string;
}

export default function ConfigView({ language }: ConfigViewProps) {
  const confirm = useConfirm()
  const areas = useAppStore((state) => state.areas)
  const positions = useAppStore((state) => state.positions)
  const shifts = useAppStore((state) => state.shifts)
  const personnel = useAppStore((state) => state.personnel)
  const rules = useAppStore((state) => state.rules)
  const tags = useAppStore((state) => state.tags)
  const blueprints = useAppStore((state) => state.blueprints)
  const updateState = useAppStore((state) => state.updateState)

  const setAreas = (val: Area[] | ((prev: Area[]) => Area[])) => 
    updateState({ areas: typeof val === 'function' ? val(areas) : val })
  
  const setPositions = (val: Position[] | ((prev: Position[]) => Position[])) => 
    updateState({ positions: typeof val === 'function' ? val(positions) : val })
  
  const setShifts = (val: Shift[] | ((prev: Shift[]) => Shift[])) => 
    updateState({ shifts: typeof val === 'function' ? val(shifts) : val })
  
  const setRules = (val: RuleOptions | ((prev: RuleOptions) => RuleOptions)) => 
    updateState({ rules: typeof val === 'function' ? val(rules) : val })
  
  const setBlueprints = (val: Blueprint[] | ((prev: Blueprint[]) => Blueprint[])) => 
    updateState({ blueprints: typeof val === 'function' ? val(blueprints) : val })

  const onConfigUpdate = (updates: Partial<AppState>) => updateState(updates)
  const [activeTab, setActiveTab] = useState('areas')

  const handleExportBlueprint = (blueprint: Blueprint) => {
    try {
      const data = JSON.stringify(blueprint, null, 2);
      const blob = new Blob([data], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${blueprint.name.replace(/\s+/g, '_')}.assemblyhall`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err: unknown) {
      toast.error("Export failed: " + (err instanceof Error ? err.message : String(err)));
    }
  }

  const handleImportBlueprint = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result;
        if (typeof content !== 'string') return;
        const blueprint = JSON.parse(content) as Blueprint;
        if (!blueprint.areas || !blueprint.positions || !blueprint.shifts) {
          throw new Error("Invalid blueprint format.");
        }
        // Ensure unique ID
        blueprint.id = "bp_" + Date.now();
        setBlueprints([...blueprints, blueprint]);
        toast.success(`Blueprint "${blueprint.name}" imported successfully!`);
      } catch (err: unknown) {
        toast.error("Import failed: " + (err instanceof Error ? err.message : String(err)));
      }
    };
    reader.readAsText(file);
  }

  const [areaForm, setAreaForm] = useState<AreaForm>({
    name: '',
    capability: '',
    style: { backgroundColor: '#ffffff', color: '#000000' },
    limitType: '',
    limitValue: '',
  })
  const [editingAreaId, setEditingAreaId] = useState<string | null>(null)
  const [editAreaForm, setEditAreaForm] = useState<Area | null>(null)

  const [posForm, setPosForm] = useState<PositionForm>({
    name: '',
    areaId: areas.length > 0 ? areas[0].id : '',
    type: 'rotational',
    limitType: '',
    limitValue: '',
    section: '',
    validShifts: [],
  })
  const [editingPosId, setEditingPosId] = useState<string | null>(null)
  const [editPosForm, setEditPosForm] = useState<Position | null>(null)

  const [shiftForm, setShiftForm] = useState({ label: '', minutes: 120 })

  const uniqueCongregations = useMemo(() => {
    return [
      ...new Set(
        personnel
          .map((p) => p.congregation)
          .filter((c): c is string => !!c && c.trim() !== ''),
      ),
    ].sort()
  }, [personnel])

  const renderConstraintSelector = (form: any, setForm: (f: any) => void) => (
    <div className="flex gap-2 items-center">
      <select
        value={form.limitType || ''}
        onChange={(e) =>
          setForm({ ...form, limitType: e.target.value, limitValue: '' })
        }
        className="border border-gray-200 p-2 rounded-xl text-xs bg-white focus:ring-2 focus:ring-blue-100 outline-none shadow-sm dark:bg-slate-700 dark:border-slate-600 dark:text-white dark:focus:ring-blue-800"
      >
        <option value="">No Constraint</option>
        <option value="keyman">Limit to Team</option>
        <option value="congregation">Limit to Cong</option>
        <option value="tag">Limit to Tag</option>
        <option value="role">Limit to Appointment</option>
      </select>
      {form.limitType && (
        <select
          value={form.limitValue || ''}
          onChange={(e) => setForm({ ...form, limitValue: e.target.value })}
          className="border border-gray-200 p-2 rounded-xl text-xs bg-white focus:ring-2 focus:ring-blue-100 outline-none shadow-sm dark:bg-slate-700 dark:border-slate-600 dark:text-white dark:focus:ring-blue-800"
        >
          <option value="">-- Select --</option>
          {form.limitType === 'keyman' &&
            personnel
              .filter((p) => p.caps && p.caps.includes('keyman'))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          {form.limitType === 'congregation' &&
            uniqueCongregations.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          {form.limitType === 'tag' &&
            tags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.name}
              </option>
            ))}
          {form.limitType === 'role' && (
            <>
              <option value="Elder">{t('role_elder', language) || 'Elder'}</option>
              <option value="MS">{t('role_ms', language) || 'MS'}</option>
              <option value="Exemplary">{t('role_exemplary', language) || 'Exemplary'}</option>
            </>
          )}
        </select>
      )}
    </div>
  )

  const getConstraintLabel = (obj: any) => {
    if (!obj.limitType) return '-'
    if (obj.limitType === 'keyman') {
      const p = personnel.find((x) => x.id === parseInt(obj.limitValue))
      return `Team: ${p ? p.name : obj.limitValue}`
    }
    if (obj.limitType === 'tag') {
      const t = tags.find((x) => x.id === obj.limitValue)
      return `Tag: ${t ? t.name : obj.limitValue}`
    }
    if (obj.limitType === 'role') {
      return `Role: ${obj.limitValue} (Min)`
    }
    return `${obj.limitType}: ${obj.limitValue}`
  }

  // --- AREA ACTIONS ---
  const addArea = () => {
    if (!areaForm.name || !areaForm.capability) return
    const id = 'area_' + Date.now()
    setAreas([...areas, { id, ...areaForm } as Area])
    setAreaForm({
      name: '',
      capability: '',
      style: { backgroundColor: '#ffffff', color: '#000000' },
      limitType: '',
      limitValue: '',
    })
  }

  const startEditArea = (area: Area) => {
    setEditingAreaId(area.id)
    setEditAreaForm({ ...area })
  }

  const saveAreaEdit = async () => {
    if (!editAreaForm || !editingAreaId) return
    const oldArea = areas.find((a) => a.id === editingAreaId)
    const updatedAreas = areas.map((a) =>
      a.id === editingAreaId ? { ...editAreaForm } : a,
    )
    setAreas(updatedAreas)

    // If constraint was cleared, ask to clear sub-positions
    if (oldArea && oldArea.limitType && !editAreaForm.limitType) {
      const affectedPositions = positions.filter(
        (p) => p.areaId === editingAreaId && p.limitType,
      )
      if (
        affectedPositions.length > 0 &&
        await confirm(
          `You cleared the constraint for "${oldArea.name}". Would you like to clear the constraints for all positions in this area as well?`,
        )
      ) {
        setPositions(
          positions.map((p) =>
            p.areaId === editingAreaId
              ? { ...p, limitType: '', limitValue: '' }
              : p,
          ),
        )
      }
    }

    setEditingAreaId(null)
    setEditAreaForm(null)
  }

  const deleteArea = async (id: string) => {
    if (await confirm('Delete area and all associated positions?')) {
      setAreas(areas.filter((a) => a.id !== id))
      setPositions(positions.filter((p) => p.areaId !== id))
    }
  }

  // --- SHIFT ACTIONS ---
  const addShift = () => {
    if (!shiftForm.label) return
    const id = 'shift_' + Date.now()
    setShifts([...shifts, { id, ...shiftForm }])
    setShiftForm({ label: '', minutes: 120 })
  }

  const deleteShift = async (id: string) => {
    if (await confirm('Delete this shift?')) {
      setShifts(shifts.filter((s) => s.id !== id))
    }
  }

  // --- POSITION ACTIONS ---
  useEffect(() => {
    if (areas.length > 0 && !posForm.areaId) {
      setPosForm((prev) => ({
        ...prev,
        areaId: areas[0].id,
      }))
    }
  }, [posForm.areaId, areas])

  const addPosition = () => {
    if (!posForm.name) return
    const id = 'pos_' + Date.now()
    setPositions([...positions, { id, ...posForm } as Position])
    setPosForm({
      ...posForm,
      name: '',
      limitType: '',
      limitValue: '',
      section: '',
    })
  }

  const startEditPos = (pos: Position) => {
    setEditingPosId(pos.id)
    setEditPosForm({ ...pos })
  }

  const savePosEdit = () => {
    if (!editPosForm || !editingPosId) return
    setPositions(
      positions.map((p) => (p.id === editingPosId ? { ...editPosForm } : p)),
    )
    setEditingPosId(null)
    setEditPosForm(null)
  }

  const deletePosition = async (id: string) => {
    if (await confirm('Delete this position?')) {
      setPositions(positions.filter((p) => p.id !== id))
    }
  }

  // --- BLUEPRINT ACTIONS ---
  const [showBlueprintModal, setShowBlueprintModal] = useState(false)
  const [blueprintName, setBlueprintName] = useState('')

  const saveBlueprint = () => {
    setBlueprintName('')
    setShowBlueprintModal(true)
  }

  const confirmSaveBlueprint = () => {
    const trimmedName = blueprintName.trim()
    if (!trimmedName) {
      toast.error('Please enter a name for this blueprint.')
      return
    }
    const newBp: Blueprint = {
      id: 'bp_' + Date.now(),
      name: trimmedName,
      areas,
      positions,
      shifts,
    }
    setBlueprints([...blueprints, newBp])
    setShowBlueprintModal(false)
    setBlueprintName('')

    // Automatically trigger unprotected download
    try {
      const data = JSON.stringify(newBp, null, 2)
      const blob = new Blob([data], { type: 'application/json' })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${trimmedName.replace(/\s+/g, '_')}.assemblyhall`
      a.click()
      window.URL.revokeObjectURL(url)
      toast.success(`Blueprint "${trimmedName}" saved and downloaded!`)
    } catch (err) {
      console.error('Auto-download failed', err)
    }
  }

  const loadBlueprint = async (bp: Blueprint) => {
    if (
      await confirm(
        'Load this template? This will replace your current Areas, Shifts, and Positions. Schedule data might become invalid.',
      )
    ) {
      onConfigUpdate({
        areas: bp.areas,
        positions: bp.positions,
        shifts: bp.shifts,
      })
    }
  }

  const deleteBlueprint = async (id: string) => {
    if (await confirm('Delete this blueprint?')) {
      setBlueprints(blueprints.filter((bp) => bp.id !== id))
    }
  }

  return (
    <div className="glass-panel p-8 rounded-3xl shadow-sm">
      <h2 className="text-2xl font-bold text-gray-900 tracking-tight mb-6 dark:text-white">
        System Configuration
      </h2>

      <div className="flex gap-2 p-1 bg-gray-100 dark:bg-slate-800 rounded-full border border-gray-200 dark:border-slate-700 w-fit mb-8 shadow-inner overflow-x-auto max-w-full">
        <button
          onClick={() => setActiveTab('areas')}
          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'areas'
            ? 'bg-white text-gray-900 shadow-sm ring-1 ring-black/5 dark:bg-slate-700 dark:text-white'
            : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'
            }`}
        >
          {t('config_areas', language)}
        </button>
        <button
          onClick={() => setActiveTab('shifts')}
          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'shifts'
            ? 'bg-white text-gray-900 shadow-sm ring-1 ring-black/5 dark:bg-slate-700 dark:text-white'
            : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'
            }`}
        >
          {t('config_shifts', language)}
        </button>
        <button
          onClick={() => setActiveTab('positions')}
          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'positions'
            ? 'bg-white text-gray-900 shadow-sm ring-1 ring-black/5 dark:bg-slate-700 dark:text-white'
            : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'
            }`}
        >
          {t('config_positions', language)}
        </button>
        <button
          onClick={() => setActiveTab('blueprints')}
          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'blueprints'
            ? 'bg-white text-gray-900 shadow-sm ring-1 ring-black/5 dark:bg-slate-700 dark:text-white'
            : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'
            }`}
        >
          {t('config_blueprints', language)}
        </button>
        <button
          onClick={() => setActiveTab('rules')}
          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'rules'
            ? 'bg-white text-gray-900 shadow-sm ring-1 ring-black/5 dark:bg-slate-700 dark:text-white'
            : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'
            }`}
        >
          {t('config_rules', language)}
        </button>
      </div>

      {activeTab === 'areas' && (
        <div>
          <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 mb-6 dark:bg-slate-800 dark:border-slate-700">
            <h3 className="font-bold mb-2 dark:text-white">
              {t('add_new_area', language) || 'Add New Area'}
            </h3>
            <div className="flex flex-wrap gap-4 items-center">
              <div>
                <input
                  placeholder={t('roster_name', language)}
                  value={areaForm.name}
                  onChange={(e) =>
                    setAreaForm({ ...areaForm, name: e.target.value })
                  }
                  className="border border-gray-200 p-2.5 rounded-xl w-64 text-sm bg-white focus:ring-2 focus:ring-blue-100 outline-none shadow-sm transition-all dark:bg-slate-700 dark:border-slate-600 dark:text-white dark:focus:ring-blue-800"
                />
              </div>
              <div>
                <input
                  placeholder={t('roster_perms', language)}
                  value={areaForm.capability}
                  onChange={(e) =>
                    setAreaForm({ ...areaForm, capability: e.target.value })
                  }
                  className="border border-gray-200 p-2.5 rounded-xl w-32 text-sm bg-white focus:ring-2 focus:ring-blue-100 outline-none shadow-sm transition-all dark:bg-slate-700 dark:border-slate-600 dark:text-white dark:focus:ring-blue-800"
                />
              </div>
              <div className="flex items-center gap-2 bg-white p-2 rounded-xl border border-gray-200 shadow-sm dark:bg-slate-700 dark:border-slate-600">
                <label className="text-xs font-bold text-gray-500 dark:text-gray-300">
                  {t('bg_color', language) || 'Bg. Color'}:
                </label>
                <input
                  type="color"
                  className="cursor-pointer"
                  value={areaForm.style.backgroundColor}
                  onChange={(e) =>
                    setAreaForm({
                      ...areaForm,
                      style: { ...areaForm.style, backgroundColor: e.target.value },
                    })
                  }
                />
                <div className="w-px h-6 bg-gray-200 dark:bg-slate-600 mx-2"></div>
                <label className="text-xs font-bold text-gray-500 dark:text-gray-300">
                  {t('text_color', language) || 'Text Color'}:
                </label>
                <input
                  type="color"
                  className="cursor-pointer"
                  value={areaForm.style.color}
                  onChange={(e) =>
                    setAreaForm({
                      ...areaForm,
                      style: { ...areaForm.style, color: e.target.value },
                    })
                  }
                />
              </div>
              <button
                onClick={addArea}
                className="ml-auto bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-full text-sm font-bold shadow-lg shadow-blue-200 active:scale-95 transition-all dark:shadow-none"
              >
                {t('btn_add', language)} {t('area', language) || 'Area'}
              </button>
            </div>
            <div className="mt-2 flex items-center">
              <span className="text-xs font-bold text-gray-500 uppercase mr-2 dark:text-gray-400">
                {t('restriction', language) || 'Restriction'}:
              </span>
              {renderConstraintSelector(areaForm, setAreaForm)}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-slate-700">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-slate-800 text-[10px] uppercase font-black tracking-wider text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-slate-700">
                  <th className="p-3 text-left">ID</th>
                  <th className="p-3 text-left">{t('roster_name', language)}</th>
                  <th className="p-3 text-left">{t('roster_perms', language)}</th>
                  <th className="p-3 text-left">
                    {t('restriction', language) || 'Restriction'}
                  </th>
                  <th className="p-3 text-left">
                    {t('preview', language) || 'Preview'}
                  </th>
                  <th className="p-3 text-center w-24">{t('action', language) || 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-700/50 bg-white dark:bg-slate-800">
                {areas.map((a) => {
                  const isEditing = editingAreaId === a.id
                  return (
                    <tr key={a.id}>
                      <td className="p-2 text-xs text-gray-400">{a.id}</td>
                      <td className="p-2">
                        {isEditing ? (
                          <input
                            value={editAreaForm?.name || ''}
                            onChange={(e) =>
                              setEditAreaForm({
                                ...editAreaForm!,
                                name: e.target.value,
                              })
                            }
                            className="border p-1 rounded w-full dark:bg-slate-700 dark:text-white"
                          />
                        ) : (
                          a.name
                        )}
                      </td>
                      <td className="p-2">
                        {isEditing ? (
                          <input
                            value={editAreaForm?.capability || ''}
                            onChange={(e) =>
                              setEditAreaForm({
                                ...editAreaForm!,
                                capability: e.target.value,
                              })
                            }
                            className="border p-1 rounded w-full dark:bg-slate-700 dark:text-white"
                          />
                        ) : (
                          a.capability
                        )}
                      </td>
                      <td className="p-2">
                        {isEditing
                          ? renderConstraintSelector(
                            editAreaForm,
                            setEditAreaForm
                          )
                          : getConstraintLabel(a)}
                      </td>
                      <td className="p-2">
                        {isEditing ? (
                          <div className="flex gap-1">
                            <input
                              type="color"
                              value={editAreaForm?.style?.backgroundColor || '#ffffff'}
                              onChange={(e) =>
                                setEditAreaForm({
                                  ...editAreaForm!,
                                  style: {
                                    ...editAreaForm!.style!,
                                    backgroundColor: e.target.value,
                                  },
                                })
                              }
                            />
                            <input
                              type="color"
                              value={editAreaForm?.style?.color || '#000000'}
                              onChange={(e) =>
                                setEditAreaForm({
                                  ...editAreaForm!,
                                  style: {
                                    ...editAreaForm!.style!,
                                    color: e.target.value,
                                  },
                                })
                              }
                            />
                          </div>
                        ) : (
                          <span
                            style={a.style}
                            className="px-2 py-0.5 rounded text-[10px] font-bold"
                          >
                            ABC
                          </span>
                        )}
                      </td>
                      <td className="p-3 flex gap-4 justify-center">
                        {isEditing ? (
                          <button
                            onClick={saveAreaEdit}
                            className="text-green-600 hover:text-green-800 font-bold bg-green-50 px-3 py-1.5 rounded-lg border border-green-200 shadow-sm transition-all"
                          >
                            <i className="fa fa-check"></i> Save
                          </button>
                        ) : (
                          <button
                            onClick={() => startEditArea(a)}
                            className="text-gray-400 hover:text-blue-600 transition-colors"
                          >
                            <i className="fa fa-pencil"></i>
                          </button>
                        )}
                        <button
                          onClick={() => deleteArea(a.id)}
                          className="text-gray-400 hover:text-red-500 transition-colors"
                        >
                          <i className="fa fa-trash"></i>
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'shifts' && (
        <div>
          <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 mb-6 dark:bg-slate-800 dark:border-slate-700">
            <h3 className="font-bold mb-3 dark:text-white">Add New Shift</h3>
            <div className="flex gap-4 items-center">
              <input
                placeholder="Shift Label (e.g. Morning)"
                value={shiftForm.label}
                onChange={(e) =>
                  setShiftForm({ ...shiftForm, label: e.target.value })
                }
                className="border border-gray-200 p-2.5 rounded-xl text-sm flex-1 bg-white focus:ring-2 focus:ring-blue-100 outline-none shadow-sm transition-all dark:bg-slate-700 dark:border-slate-600 dark:text-white dark:focus:ring-blue-800"
              />
              <input
                type="number"
                placeholder="Min"
                value={shiftForm.minutes}
                onChange={(e) =>
                  setShiftForm({
                    ...shiftForm,
                    minutes: parseInt(e.target.value),
                  })
                }
                className="border border-gray-200 p-2.5 rounded-xl text-sm w-24 bg-white focus:ring-2 focus:ring-blue-100 outline-none shadow-sm transition-all dark:bg-slate-700 dark:border-slate-600 dark:text-white dark:focus:ring-blue-800"
              />
              <button
                onClick={addShift}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-full text-sm font-bold shadow-lg shadow-blue-200 active:scale-95 transition-all dark:shadow-none"
              >
                {t('btn_add', language)}
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-slate-700">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-slate-800 text-[10px] uppercase font-black tracking-wider text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-slate-700">
                  <th className="p-3 text-left">ID</th>
                  <th className="p-3 text-left">{t('label', language) || 'Label'}</th>
                  <th className="p-3 text-center">
                    {t('minutes', language) || 'Minutes'}
                  </th>
                  <th className="p-3 text-center w-24">{t('action', language) || 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-700/50 bg-white dark:bg-slate-800">
                {shifts.map((s) => (
                  <tr key={s.id}>
                    <td className="p-2 text-xs text-gray-400">{s.id}</td>
                    <td className="p-2 font-medium">{s.label}</td>
                    <td className="p-2">{s.minutes}</td>
                    <td className="p-3 text-center">
                      <button
                        onClick={() => deleteShift(s.id)}
                        className="text-gray-400 hover:text-red-500 transition-colors"
                      >
                        <i className="fa fa-trash"></i>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'positions' && (
        <div>
          <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 mb-6 dark:bg-slate-800 dark:border-slate-700">
            <h3 className="font-bold mb-3 dark:text-white">Add New Position</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1 ml-1 dark:text-gray-400">
                  Name
                </label>
                <input
                  placeholder="Position Name"
                  value={posForm.name}
                  onChange={(e) =>
                    setPosForm({ ...posForm, name: e.target.value })
                  }
                  className="border border-gray-200 p-2.5 rounded-xl text-sm w-full bg-white focus:ring-2 focus:ring-blue-100 outline-none shadow-sm transition-all dark:bg-slate-700 dark:border-slate-600 dark:text-white dark:focus:ring-blue-800"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1 ml-1 dark:text-gray-400">
                  Area
                </label>
                <select
                  value={posForm.areaId}
                  onChange={(e) =>
                    setPosForm({ ...posForm, areaId: e.target.value })
                  }
                  className="border border-gray-200 p-2.5 rounded-xl text-sm w-full bg-white focus:ring-2 focus:ring-blue-100 outline-none shadow-sm transition-all dark:bg-slate-700 dark:border-slate-600 dark:text-white dark:focus:ring-blue-800"
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1 ml-1 dark:text-gray-400">
                  Type
                </label>
                <select
                  value={posForm.type}
                  onChange={(e) =>
                    setPosForm({ ...posForm, type: e.target.value })
                  }
                  className="border border-gray-200 p-2.5 rounded-xl text-sm w-full bg-white focus:ring-2 focus:ring-blue-100 outline-none shadow-sm transition-all dark:bg-slate-700 dark:border-slate-600 dark:text-white dark:focus:ring-blue-800"
                >
                  <option value="rotational">Rotational (Shifts)</option>
                  <option value="auditorium">All Day (Single Person)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1 ml-1 dark:text-gray-400">
                  Section / Key Man / Mirror
                </label>
                <div className="flex gap-2">
                  <input
                    placeholder="Sect (e.g. A)"
                    value={posForm.section}
                    onChange={(e) =>
                      setPosForm({ ...posForm, section: e.target.value })
                    }
                    className="border border-gray-200 p-2.5 rounded-xl text-sm w-full bg-white focus:ring-2 focus:ring-blue-100 outline-none shadow-sm transition-all dark:bg-slate-700 dark:border-slate-600 dark:text-white dark:focus:ring-blue-800"
                  />
                  <select
                    value={posForm.mirrorOf || ''}
                    onChange={(e) => setPosForm({ ...posForm, mirrorOf: e.target.value })}
                    className="border border-gray-200 p-2.5 rounded-xl text-xs w-full bg-white focus:ring-2 focus:ring-blue-100 outline-none shadow-sm transition-all dark:bg-slate-700 dark:border-slate-600 dark:text-white dark:focus:ring-blue-800"
                  >
                    <option value="">-- No Mirror --</option>
                    {positions.filter(p => !p.mirrorOf).map(p => (
                      <option key={p.id} value={p.id}>Mirror: {p.name}</option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1.5 cursor-pointer min-w-max bg-white p-2.5 border border-gray-200 rounded-xl shadow-sm dark:bg-slate-700 dark:border-slate-600">
                    <input
                      type="checkbox"
                      checked={posForm.keyMan}
                      onChange={(e) =>
                        setPosForm({ ...posForm, keyMan: e.target.checked })
                      }
                      className="w-4 h-4 rounded text-blue-600"
                    />
                    <span className="text-sm font-bold text-gray-700 dark:text-white">
                      KM
                    </span>
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1 ml-1 dark:text-gray-400">
                  Specific Time / Note (Optional)
                </label>
                <input
                  placeholder="e.g. 10:15 AM or During Song"
                  value={posForm.timeNote || ''}
                  onChange={(e) =>
                    setPosForm({ ...posForm, timeNote: e.target.value })
                  }
                  className="border border-gray-200 p-2.5 rounded-xl text-sm w-full bg-white focus:ring-2 focus:ring-blue-100 outline-none shadow-sm transition-all dark:bg-slate-700 dark:border-slate-600 dark:text-white dark:focus:ring-blue-800"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-bold uppercase text-gray-400 mb-2 ml-1">
                Active During These Shifts (Leave empty for ALL)
              </label>
              <div className="flex flex-wrap gap-4 bg-white p-3 rounded-xl border border-gray-200 dark:bg-slate-800 dark:border-slate-700">
                {shifts.map(s => {
                  const currentShifts = posForm.validShifts || [];
                  const isActive = currentShifts.includes(s.id);
                  return (
                    <label key={s.id} className="flex items-center gap-2 cursor-pointer group">
                      <input
                        type="checkbox"
                        checked={isActive}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...currentShifts, s.id]
                            : currentShifts.filter(x => x !== s.id);
                          setPosForm({ ...posForm, validShifts: next });
                        }}
                        className="w-4 h-4 rounded text-blue-600"
                      />
                      <span className={`text-xs font-bold ${isActive ? 'text-blue-600' : 'text-gray-500 group-hover:text-gray-700'}`}>{s.label}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="flex justify-between items-center mt-4">
              <div className="flex items-center">
                <span className="text-xs font-bold text-gray-500 uppercase mr-2">
                  Restriction:
                </span>
                {renderConstraintSelector(posForm, setPosForm)}
              </div>
              <button
                onClick={addPosition}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-full text-sm font-bold shadow-lg shadow-blue-200 active:scale-95 transition-all dark:shadow-none"
              >
                Add Position
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-slate-700">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-slate-800 text-[10px] uppercase font-black tracking-wider text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-slate-700">
                  <th className="p-3 text-left">ID</th>
                  <th className="p-3 text-left">{t('roster_name', language)}</th>
                  <th className="p-3 text-left">{t('area', language) || 'Area'}</th>
                  <th className="p-3 text-left">
                    {t('restriction', language) || 'Restriction'}
                  </th>
                  <th className="p-3 text-left">
                    {t('sect', language) || 'Sect'}
                  </th>
                  <th className="p-3 text-left">Mirror</th>
                  <th className="p-3 text-left">Active Shifts</th>
                  <th className="p-3 text-left">
                    {t('type', language) || 'Type'}
                  </th>
                  <th className="p-3 text-center w-24">{t('action', language) || 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-700/50 bg-white dark:bg-slate-800">
                {positions.map((p) => {
                  const isEditing = editingPosId === p.id
                  const displayConstraint = getConstraintLabel(p)

                  return (
                    <tr key={p.id}>
                      <td className="p-2 text-xs text-gray-400">{p.id}</td>
                      <td className="p-2">
                        {isEditing ? (
                          <input
                            value={editPosForm?.name || ''}
                            onChange={(e) =>
                              setEditPosForm({ ...editPosForm!, name: e.target.value })
                            }
                            className="border p-1 rounded w-full dark:bg-slate-700 dark:text-white"
                          />
                        ) : (
                          p.name
                        )}
                      </td>
                      <td className="p-2">
                        {isEditing ? (
                          <select
                            value={editPosForm?.areaId || ''}
                            onChange={(e) =>
                              setEditPosForm({
                                ...editPosForm!,
                                areaId: e.target.value,
                              })
                            }
                            className="border p-1 rounded w-full dark:bg-slate-700 dark:text-white"
                          >
                            {areas.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          areas.find((a) => a.id === p.areaId)?.name || p.areaId
                        )}
                      </td>
                      <td className="p-2 text-xs">
                        {isEditing
                          ? renderConstraintSelector(editPosForm, setEditPosForm)
                          : displayConstraint}
                      </td>
                      <td className="p-2 flex flex-col items-center gap-1">
                        {isEditing ? (
                          <>
                            <input
                              value={editPosForm?.section || ''}
                              onChange={(e) =>
                                setEditPosForm({
                                  ...editPosForm!,
                                  section: e.target.value,
                                })
                              }
                              className="border p-1 rounded w-8 text-center dark:bg-slate-700 dark:text-white"
                              title="Section"
                            />
                            <label className="flex items-center gap-1 cursor-pointer bg-white p-1 border border-gray-200 rounded text-[10px] dark:bg-slate-700 dark:border-slate-600">
                              <input
                                type="checkbox"
                                checked={!!editPosForm?.keyMan}
                                onChange={(e) =>
                                  setEditPosForm({ ...editPosForm!, keyMan: e.target.checked })
                                }
                                className="w-3 h-3 rounded text-blue-600"
                              />
                              <span className="font-bold text-gray-700 dark:text-white">KM</span>
                            </label>
                          </>
                        ) : (
                          <>
                            <span className="text-xs">{p.section || '-'}</span>
                            {p.keyMan && (
                              <span className="bg-yellow-100 text-yellow-800 text-[9px] px-1 py-0.5 rounded font-bold dark:bg-yellow-900/30 dark:text-yellow-400">
                                KM
                              </span>
                            )}
                          </>
                        )}
                      </td>
                      <td className="p-2">
                        {isEditing ? (
                          <div className="flex flex-col gap-1">
                            <input
                              placeholder="Time Note"
                              value={editPosForm?.timeNote || ''}
                              onChange={(e) => setEditPosForm({ ...editPosForm!, timeNote: e.target.value })}
                              className="border p-1 rounded w-full text-[10px] dark:bg-slate-700 dark:text-white"
                            />
                            <select
                              value={editPosForm?.mirrorOf || ''}
                              onChange={(e) => setEditPosForm({ ...editPosForm!, mirrorOf: e.target.value })}
                              className="border p-1 rounded w-full text-[10px] dark:bg-slate-700 dark:text-white"
                            >
                              <option value="">-- No Mirror --</option>
                              {positions.filter(pos => pos.id !== p.id && !pos.mirrorOf).map(pos => (
                                <option key={pos.id} value={pos.id}>{pos.name}</option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-1">
                            {p.timeNote && (
                              <span className="text-[10px] bg-yellow-50 text-yellow-700 px-1 rounded font-black border border-yellow-100 uppercase">
                                🕒 {p.timeNote}
                              </span>
                            )}
                            <span className="text-[10px] text-orange-600 font-bold uppercase">
                              {p.mirrorOf ? `Linked to ${positions.find(x => x.id === p.mirrorOf)?.name}` : ''}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="p-2">
                        {isEditing ? (
                          <div className="flex flex-col gap-1">
                            {shifts.map(s => (
                              <label key={s.id} className="flex items-center gap-1 text-[9px] font-bold">
                                <input
                                  type="checkbox"
                                  checked={(editPosForm?.validShifts || []).includes(s.id)}
                                  onChange={(e) => {
                                    const current = editPosForm?.validShifts || [];
                                    const next = e.target.checked
                                      ? [...current, s.id]
                                      : current.filter(x => x !== s.id);
                                    setEditPosForm({ ...editPosForm!, validShifts: next });
                                  }}
                                />
                                {s.label.split(' ')[0]}
                              </label>
                            ))}
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {(!p.validShifts || p.validShifts.length === 0) ? (
                              <span className="text-[9px] text-gray-400">All Shifts</span>
                            ) : (
                              p.validShifts.map(sid => (
                                <span key={sid} className="text-[9px] bg-blue-50 text-blue-600 px-1 rounded font-bold">
                                  {shifts.find(s => s.id === sid)?.label.split(' ')[0] || sid}
                                </span>
                              ))
                            )}
                          </div>
                        )}
                      </td>
                      <td className="p-2 text-xs">
                        {isEditing ? (
                          <select
                            value={editPosForm?.type || ''}
                            onChange={(e) =>
                              setEditPosForm({ ...editPosForm!, type: e.target.value })
                            }
                            className="border p-1 rounded dark:bg-slate-700 dark:text-white"
                          >
                            <option value="rotational">Rot</option>
                            <option value="auditorium">All</option>
                          </select>
                        ) : (
                          p.type
                        )}
                      </td>
                      <td className="p-3 flex gap-4 justify-center">
                        {isEditing ? (
                          <button
                            onClick={savePosEdit}
                            className="text-green-600 hover:text-green-800 font-bold bg-green-50 px-3 py-1.5 rounded-lg border border-green-200 shadow-sm transition-all"
                          >
                            <i className="fa fa-check"></i> Save
                          </button>
                        ) : (
                          <button
                            onClick={() => startEditPos(p)}
                            className="text-gray-400 hover:text-blue-600 transition-colors"
                          >
                            <i className="fa fa-pencil"></i>
                          </button>
                        )}
                        <button
                          onClick={() => deletePosition(p.id)}
                          className="text-gray-400 hover:text-red-500 transition-colors"
                        >
                          <i className="fa fa-trash"></i>
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'blueprints' && (
        <div>
          <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100 mb-8 dark:bg-blue-900/20 dark:border-blue-800">
            <h3 className="font-bold text-blue-900 dark:text-blue-300 mb-2">
              {t('save_current_layout', language)}
            </h3>
            <p className="text-sm text-blue-700 dark:text-blue-400 mb-4">
              {t('save_layout_desc', language)}
            </p>
            <div className="flex gap-3">
              <button
                onClick={saveBlueprint}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-full text-sm font-bold shadow-lg shadow-blue-200 transition-all active:scale-95 flex items-center gap-2 dark:shadow-none"
              >
                <i className="fa fa-save"></i>
                {t('btn_save_blueprint', language)}
              </button>
              <label className="bg-white border border-gray-200 text-gray-700 px-6 py-2.5 rounded-full text-sm font-bold cursor-pointer hover:bg-gray-50 hover:text-blue-600 shadow-sm transition-all flex items-center gap-2 dark:bg-slate-800 dark:border-slate-700 dark:text-blue-400 dark:hover:bg-slate-700 active:scale-95">
                <i className="fa fa-file-import"></i>
                Import .assemblyhall
                <input type="file" accept=".assemblyhall" onChange={handleImportBlueprint} className="hidden" />
              </label>
            </div>
          </div>

          <h3 className="font-bold mb-4 dark:text-white">Saved Blueprints</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {blueprints.length === 0 ? (
              <p>{t('no_blueprints', language)}</p>
            ) : (
              blueprints.map((bp) => (
                <div
                  key={bp.id}
                  className="bg-white border border-gray-200 p-4 rounded-2xl flex justify-between items-center hover:border-blue-300 transition-all dark:bg-slate-800 dark:border-slate-700"
                >
                  <div>
                    <h4 className="font-bold text-gray-800 dark:text-white">
                      {bp.name}
                    </h4>
                    {bp.id !== 'bp_default_assembly' && (
                      <p className="text-[10px] text-gray-400 uppercase font-black">
                        {new Date(
                          parseInt(bp.id.split('_')[1]),
                        ).toLocaleDateString()}
                      </p>
                    )}
                    <div className="flex gap-3 mt-1">
                      <div className="text-[8px] font-bold uppercase text-gray-400">
                        {t('config_areas', language)}: {bp.areas.length}
                      </div>
                      <div className="text-[8px] font-bold uppercase text-gray-400">
                        {t('config_shifts', language)}: {bp.shifts.length}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => loadBlueprint(bp)}
                      className="bg-blue-50 text-blue-600 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-blue-100 transition-all active:scale-95 dark:bg-blue-900/30 dark:text-blue-400"
                      title="Apply this template"
                    >
                      {t('btn_load_template', language)}
                    </button>
                    <button
                      onClick={() => handleExportBlueprint(bp)}
                      className="bg-gray-50 text-gray-600 px-3 py-1.5 rounded-lg text-xs font-bold border border-gray-200 hover:bg-white hover:text-blue-600 shadow-sm transition-all active:scale-95 dark:bg-slate-700 dark:text-gray-300 dark:border-slate-600"
                      title="Export as .assemblyhall"
                    >
                      <i className="fa fa-share-nodes"></i>
                    </button>
                    {bp.id !== 'bp_default_assembly' && (
                      <button
                        onClick={() => deleteBlueprint(bp.id)}
                        className="text-gray-300 hover:text-red-500 transition-colors px-2"
                      >
                        <i className="fa fa-trash"></i>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'rules' && (
        <RulesView rules={rules} setRules={setRules} language={language} />
      )}

      {showBlueprintModal && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4 animate-in fade-in duration-200"
          onClick={() => setShowBlueprintModal(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-200 dark:border-slate-800 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 flex items-center justify-center text-lg">
                  <i className="fa fa-layer-group"></i>
                </div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                  {t('btn_save_blueprint', language)}
                </h3>
              </div>
              <label className="block text-sm text-gray-600 dark:text-gray-300 mb-2">
                Enter a name for this blueprint:
              </label>
              <input
                type="text"
                autoFocus
                value={blueprintName}
                onChange={(e) => setBlueprintName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') confirmSaveBlueprint()
                  if (e.key === 'Escape') setShowBlueprintModal(false)
                }}
                placeholder="e.g. Assembly Hall Main Layout"
                className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div className="p-4 bg-gray-50 dark:bg-slate-800/50 border-t border-gray-100 dark:border-slate-800 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowBlueprintModal(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-slate-700 transition-colors"
              >
                {t('btn_cancel', language)}
              </button>
              <button
                type="button"
                onClick={confirmSaveBlueprint}
                className="px-5 py-2 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-sm"
              >
                {t('btn_save_blueprint', language)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
