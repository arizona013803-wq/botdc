const { SlashCommandBuilder } = require('discord.js');
const db = require('../db');
const { formatDuration } = require('../utils');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sprawdzczasy')
        .setDescription('Pokazuje czasy wszystkich, którzy byli na służbie'),
    async execute(interaction) {
        const all = db.getAllUsers ? db.getAllUsers() : [];
        if (!all.length) {
            await interaction.reply({ content: 'Brak danych o służbie.', flags: 64 });
            return;
        }
        const msg = all
            .filter(u => u.total_duty > 0)
            .sort((a, b) => (b.total_duty || 0) - (a.total_duty || 0))
            .map(u => `<@${u.user_id}>: ${formatDuration(u.total_duty + (u.status === 'duty' && u.since ? Date.now() - u.since : 0))}`)
            .join('\n');
        await interaction.reply({ content: `Czasy wszystkich:\n${msg || 'Brak'}`, flags: 64 });
    }
};