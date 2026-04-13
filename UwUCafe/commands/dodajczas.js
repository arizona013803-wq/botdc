const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../db');
const { sendTabletLog } = require('../utils');
const LOG_CHANNEL_ID = '1481743328289624186'; 

module.exports = {
    data: new SlashCommandBuilder()
        .setName('dodajczas')
        .setDescription('Dodaje czas pracy (w minutach) wybranemu użytkownikowi')
        .addUserOption(option =>
            option.setName('uzytkownik')
                .setDescription('Użytkownik, któremu dodać czas')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('minuty')
                .setDescription('Liczba minut do dodania')
                .setRequired(true)
                .setMinValue(1))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    async execute(interaction) {
        const user = interaction.options.getUser('uzytkownik');
        const minutes = interaction.options.getInteger('minuty');
        const dbUser = db.getUser(user.id);

        let newDuty;
        if (!dbUser) {
            newDuty = minutes * 60 * 1000;
            db.upsertUser(user.id, user.username, {
                total_duty: newDuty,
                total_break: 0,
                status: null,
                since: null
            });
        } else {
            newDuty = (dbUser.total_duty || 0) + (minutes * 60 * 1000);
            db.upsertUser(user.id, user.username, {
                total_duty: newDuty,
                total_break: dbUser.total_break,
                status: dbUser.status,
                since: dbUser.since
            });
        }

        await sendTabletLog(
            interaction.client,
            LOG_CHANNEL_ID,
            'dodajczas',
            user,
            {
                moderator: interaction.user.id,
                minutes,
                previousDuty: dbUser ? dbUser.total_duty : 0,
                newDuty,
                timestamp: Date.now()
            }
        );

        await interaction.reply({
            content: `Dodano ${minutes} minut do czasu pracy użytkownika <@${user.id}>.`,
            allowedMentions: { users: [] },
            flags: 64
        });
    }
};