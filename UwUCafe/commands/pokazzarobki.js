const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../db');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('pokazzarobki')
        .setDescription('Wyœwietl wszystkie role ze stawkami godzinowymi')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    async execute(interaction) {
        const rolesPays = db.getAllRolesPay();
        if (!rolesPays || rolesPays.length === 0) {
            await interaction.reply({ content: 'Brak ustawionych stawek dla ról.', flags: 64 });
            return;
        }

        const list = rolesPays.map(rp => `**${rp.role_name}**: ${rp.pay_per_hour}$ / 1h`).join('\n');
        await interaction.reply({ content: `Lista stawek dla ról:\n${list}`, flags: 64 });
    }
};