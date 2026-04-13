const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../db');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('edytujzarobki')
        .setDescription('Edytuj stawkę godzinową dla roli')
        .addRoleOption(option =>
            option.setName('rola')
                .setDescription('Rola do edycji')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('kwota')
                .setDescription('Nowa stawka za godzinę')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    async execute(interaction) {
        const role = interaction.options.getRole('rola');
        const pay = interaction.options.getInteger('kwota');
        db.setRolePay(role.id, role.name, pay);
        await interaction.reply({ content: `Stawka dla roli **${role.name}** została ustawiona na **${pay}$**/1h 💵`, flags: 64 });
    }
};