// UNCOMPILED SCAFFOLD STUB - not built or tested (UE5 is not installed on the development machine).
using UnrealBuildTool;

public class PatnaLife : ModuleRules
{
    public PatnaLife(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new[] { "Core", "CoreUObject", "Engine", "InputCore", "EnhancedInput", "UMG" });
    }
}
