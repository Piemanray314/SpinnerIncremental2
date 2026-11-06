import type { Feedback } from '../runtime/failures'

export function ActionFeedback({ feedback, dismiss }: { feedback: Feedback | null; dismiss: () => void }) {
  if (!feedback) return null
  return <div className="action-feedback" role="status"><p>{feedback.message}</p><button onClick={dismiss}>Dismiss</button></div>
}
