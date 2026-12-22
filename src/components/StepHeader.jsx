// Onboarding progress: a Back link (left out on step 1) and "Step n of 3".
export default function StepHeader({ step, back }) {
  return (
    <div className="step-header">
      {back ? <a className="premium-back-button" href={`#${back}`}>‹ <span>Back</span></a> : <span />}
      <span>Step {step} of 3</span>
    </div>
  )
}
