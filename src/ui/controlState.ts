// A short save is guarded by the controller; it must not pulse the visual state
// of every unrelated control. Persistent locks still disable economic editing.
export const editsDisabled = (mode: string, pending: unknown) => mode !== 'active' || !!pending
