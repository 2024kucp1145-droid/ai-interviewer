import { InterviewTools } from '@/components/app/interviews/InterviewTools';
import type { RoleWizardModel } from './useRoleWizard';
export function Tools({ model }: { model: RoleWizardModel }) {
  const {
    terminalRequired,
    dsaEnabled,
    wordEditorRequired,
    compilerLangs,
    setCompilerLangs,
    setWordEditorRequired,
    changeCompiler,
  } = model;
  return (
    <>
      <InterviewTools
        compiler={terminalRequired || dsaEnabled}
        written={wordEditorRequired}
        hasTasks={dsaEnabled}
        languages={compilerLangs}
        onLanguages={setCompilerLangs}
        onWritten={setWordEditorRequired}
        onCompiler={changeCompiler}
      />
    </>
  );
}
