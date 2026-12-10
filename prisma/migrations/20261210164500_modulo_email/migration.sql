-- O perfil de sistema (Administrador) ganha acesso total ao novo módulo E-mail.
INSERT INTO "role_permissions" ("id", "roleId", "module", "action")
SELECT 'email_' || r."id" || '_' || a.action, r."id", 'email', a.action
FROM "roles" r CROSS JOIN (VALUES ('ver'), ('criar'), ('editar'), ('excluir'), ('exportar')) AS a(action)
WHERE r."isSystem" = true
ON CONFLICT DO NOTHING;
