const { SlashCommandBuilder } = require('discord.js');
const db = require('../db');
const { formatDuration } = require('../utils');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sprawdzczas')
        .setDescription('Pokazuje Twój łączny czas na służbie'),
    async execute(interaction) {
        const user = db.getUser(interaction.user.id);
        const total = user ? user.total_duty + (user.status === 'duty' && user.since ? Date.now() - user.since : 0) : 0;
        await interaction.reply({ content: `Twój łączny czas na służbie: ${formatDuration(total)}`, flags: 64 });
    }
};