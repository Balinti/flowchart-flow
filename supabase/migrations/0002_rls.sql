-- FlowChart Flow Row Level Security Policies
-- Version: 0002_rls.sql

-- Enable RLS on all tables
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflow_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflow_version_approvers ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflow_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflow_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE entitlements ENABLE ROW LEVEL SECURITY;

-- Helper function to check workspace membership
CREATE OR REPLACE FUNCTION is_workspace_member(ws_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM workspace_members
        WHERE workspace_id = ws_id
        AND user_id = auth.uid()
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper function to get user's workspace ID
CREATE OR REPLACE FUNCTION get_user_workspace_id()
RETURNS UUID AS $$
BEGIN
    RETURN (
        SELECT workspace_id FROM workspace_members
        WHERE user_id = auth.uid()
        LIMIT 1
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Workspaces policies
CREATE POLICY "Users can view their own workspaces"
    ON workspaces FOR SELECT
    USING (is_workspace_member(id));

CREATE POLICY "Users can create workspaces"
    ON workspaces FOR INSERT
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Workspace owners can update their workspace"
    ON workspaces FOR UPDATE
    USING (owner_id = auth.uid());

CREATE POLICY "Workspace owners can delete their workspace"
    ON workspaces FOR DELETE
    USING (owner_id = auth.uid());

-- Workspace members policies
CREATE POLICY "Users can view workspace members of their workspaces"
    ON workspace_members FOR SELECT
    USING (is_workspace_member(workspace_id));

CREATE POLICY "Users can join workspaces they create"
    ON workspace_members FOR INSERT
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Workspace owners can manage members"
    ON workspace_members FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM workspaces
            WHERE id = workspace_id
            AND owner_id = auth.uid()
        )
    );

CREATE POLICY "Workspace owners can remove members"
    ON workspace_members FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM workspaces
            WHERE id = workspace_id
            AND owner_id = auth.uid()
        )
        OR user_id = auth.uid()
    );

-- Workflows policies
CREATE POLICY "Users can view workflows in their workspace"
    ON workflows FOR SELECT
    USING (is_workspace_member(workspace_id));

CREATE POLICY "Users can create workflows in their workspace"
    ON workflows FOR INSERT
    WITH CHECK (is_workspace_member(workspace_id));

CREATE POLICY "Users can update workflows in their workspace"
    ON workflows FOR UPDATE
    USING (is_workspace_member(workspace_id));

CREATE POLICY "Users can delete workflows in their workspace"
    ON workflows FOR DELETE
    USING (is_workspace_member(workspace_id));

-- Workflow versions policies
CREATE POLICY "Users can view versions of workflows in their workspace"
    ON workflow_versions FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM workflows
            WHERE workflows.id = workflow_versions.workflow_id
            AND is_workspace_member(workflows.workspace_id)
        )
    );

CREATE POLICY "Users can create versions in their workspace workflows"
    ON workflow_versions FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM workflows
            WHERE workflows.id = workflow_versions.workflow_id
            AND is_workspace_member(workflows.workspace_id)
        )
    );

CREATE POLICY "Users can update versions in their workspace"
    ON workflow_versions FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM workflows
            WHERE workflows.id = workflow_versions.workflow_id
            AND is_workspace_member(workflows.workspace_id)
        )
    );

-- Workflow version approvers policies
CREATE POLICY "Users can view approvers for versions in their workspace"
    ON workflow_version_approvers FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM workflow_versions
            JOIN workflows ON workflows.id = workflow_versions.workflow_id
            WHERE workflow_versions.id = workflow_version_approvers.version_id
            AND is_workspace_member(workflows.workspace_id)
        )
    );

CREATE POLICY "Users can manage approvers in their workspace"
    ON workflow_version_approvers FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM workflow_versions
            JOIN workflows ON workflows.id = workflow_versions.workflow_id
            WHERE workflow_versions.id = workflow_version_approvers.version_id
            AND is_workspace_member(workflows.workspace_id)
        )
    );

CREATE POLICY "Users can update approvers in their workspace"
    ON workflow_version_approvers FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM workflow_versions
            JOIN workflows ON workflows.id = workflow_versions.workflow_id
            WHERE workflow_versions.id = workflow_version_approvers.version_id
            AND is_workspace_member(workflows.workspace_id)
        )
    );

CREATE POLICY "Users can delete approvers in their workspace"
    ON workflow_version_approvers FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM workflow_versions
            JOIN workflows ON workflows.id = workflow_versions.workflow_id
            WHERE workflow_versions.id = workflow_version_approvers.version_id
            AND is_workspace_member(workflows.workspace_id)
        )
    );

-- Workflow approvals policies
CREATE POLICY "Users can view approvals for versions in their workspace"
    ON workflow_approvals FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM workflow_versions
            JOIN workflows ON workflows.id = workflow_versions.workflow_id
            WHERE workflow_versions.id = workflow_approvals.version_id
            AND is_workspace_member(workflows.workspace_id)
        )
    );

CREATE POLICY "Users can create their own approvals"
    ON workflow_approvals FOR INSERT
    WITH CHECK (
        approver_user_id = auth.uid() AND
        EXISTS (
            SELECT 1 FROM workflow_versions
            JOIN workflows ON workflows.id = workflow_versions.workflow_id
            WHERE workflow_versions.id = workflow_approvals.version_id
            AND is_workspace_member(workflows.workspace_id)
        )
    );

CREATE POLICY "Users can update their own approvals"
    ON workflow_approvals FOR UPDATE
    USING (approver_user_id = auth.uid());

-- Workflow comments policies
CREATE POLICY "Users can view comments in their workspace"
    ON workflow_comments FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM workflows
            WHERE workflows.id = workflow_comments.workflow_id
            AND is_workspace_member(workflows.workspace_id)
        )
    );

CREATE POLICY "Users can create comments in their workspace"
    ON workflow_comments FOR INSERT
    WITH CHECK (
        created_by = auth.uid() AND
        EXISTS (
            SELECT 1 FROM workflows
            WHERE workflows.id = workflow_comments.workflow_id
            AND is_workspace_member(workflows.workspace_id)
        )
    );

CREATE POLICY "Users can update their own comments"
    ON workflow_comments FOR UPDATE
    USING (created_by = auth.uid());

CREATE POLICY "Users can delete their own comments"
    ON workflow_comments FOR DELETE
    USING (created_by = auth.uid());

-- Audit events policies
CREATE POLICY "Users can view audit events in their workspace"
    ON audit_events FOR SELECT
    USING (is_workspace_member(workspace_id));

CREATE POLICY "Users can create audit events in their workspace"
    ON audit_events FOR INSERT
    WITH CHECK (is_workspace_member(workspace_id));

-- Subscriptions policies
CREATE POLICY "Users can view their workspace subscription"
    ON subscriptions FOR SELECT
    USING (is_workspace_member(workspace_id));

CREATE POLICY "Users can create subscription for their workspace"
    ON subscriptions FOR INSERT
    WITH CHECK (is_workspace_member(workspace_id));

CREATE POLICY "Users can update their workspace subscription"
    ON subscriptions FOR UPDATE
    USING (is_workspace_member(workspace_id));

-- Entitlements policies
CREATE POLICY "Users can view their workspace entitlements"
    ON entitlements FOR SELECT
    USING (is_workspace_member(workspace_id));

CREATE POLICY "Users can create entitlements for their workspace"
    ON entitlements FOR INSERT
    WITH CHECK (is_workspace_member(workspace_id));

CREATE POLICY "Users can update their workspace entitlements"
    ON entitlements FOR UPDATE
    USING (is_workspace_member(workspace_id));
